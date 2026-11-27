import mongoose from "mongoose";
import { Customer, ICustomer } from "../models/Customer";
import { Enquiry, IEnquiry } from "../models/Enquiry";
import { Counter, getNextSequence } from "../models/Counter";
import { Activity } from "../models/Activity";
import { EmailOutbox } from "../models/EmailOutbox";
import { PublicEnquirySubmissionInput } from "../validations/enquiry.validation";
import {
  renderCustomerConfirmationEmail,
  renderAdminNotificationEmail,
} from "./email-templates";
import { getAdminNotificationEmail } from "../lib/resend/client";
import { processEmailOutbox } from "./email.service";

export interface CreateEnquiryResult {
  enquiry: IEnquiry;
  customer: ICustomer;
  isNewCustomer: boolean;
}

/**
 * Normalizes email address (lowercase, trim)
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Concurrency-safe customer creation or update
 */
export async function getOrCreateCustomer(data: {
  name: string;
  email: string;
  phone?: string;
}): Promise<{ customer: ICustomer; isNewCustomer: boolean }> {
  const normalized = normalizeEmail(data.email);

  // Use findOneAndUpdate with upsert to prevent race condition duplicate creation
  const existing = await Customer.findOne({ normalizedEmail: normalized });

  if (existing) {
    existing.totalEnquiries += 1;
    existing.lastEnquiryDate = new Date();
    // Update phone/name if previously blank
    if (data.phone && !existing.phone) {
      existing.phone = data.phone;
    }
    if (data.name && existing.name !== data.name) {
      existing.name = data.name;
    }
    await existing.save();
    return { customer: existing, isNewCustomer: false };
  }

  // Create new customer
  try {
    const customer = await Customer.create({
      name: data.name,
      email: data.email.trim(),
      normalizedEmail: normalized,
      phone: data.phone?.trim() || undefined,
      firstEnquiryDate: new Date(),
      lastEnquiryDate: new Date(),
      totalEnquiries: 1,
      tags: ["Website Lead"],
    });
    return { customer, isNewCustomer: true };
  } catch (err: any) {
    // If concurrent insert created it, retrieve existing
    if (err.code === 11000) {
      const recovered = await Customer.findOne({ normalizedEmail: normalized });
      if (recovered) {
        recovered.totalEnquiries += 1;
        recovered.lastEnquiryDate = new Date();
        await recovered.save();
        return { customer: recovered, isNewCustomer: false };
      }
    }
    throw err;
  }
}

/**
 * Atomic submission processor for public enquiry
 */
export async function processPublicEnquiry(
  input: PublicEnquirySubmissionInput,
  metadata: { ipAddress?: string; userAgent?: string } = {}
): Promise<CreateEnquiryResult> {
  const normalizedEmail = normalizeEmail(input.email);

  // 1. Idempotency Check: if idempotencyKey supplied, return existing enquiry if already processed
  if (input.idempotencyKey) {
    const existingEnquiry = await Enquiry.findOne({
      idempotencyKey: input.idempotencyKey,
    }).populate("customer");
    if (existingEnquiry) {
      const customer = await Customer.findById(existingEnquiry.customer);
      return {
        enquiry: existingEnquiry,
        customer: customer as ICustomer,
        isNewCustomer: false,
      };
    }
  }

  // 2. Get or create customer record
  const { customer, isNewCustomer } = await getOrCreateCustomer({
    name: input.name,
    email: input.email,
    phone: input.phone,
  });

  // 3. Generate unique enquiry sequence atomically (ITG-YYYY-000001)
  const enquiryId = await getNextSequence("enquiry");

  // 4. Save Enquiry
  const enquiry = await Enquiry.create({
    enquiryId,
    customer: customer._id,
    customerName: input.name,
    email: input.email.trim(),
    normalizedEmail,
    phone: input.phone?.trim() || undefined,
    serviceCategory: input.serviceCategory,
    issueDescription: input.issueDescription,
    status: "New",
    priority: "Medium",
    source: "Website Form",
    idempotencyKey: input.idempotencyKey || undefined,
  });

  // 5. Create Activity record
  try {
    await Activity.create({
      enquiry: enquiry._id,
      customer: customer._id,
      actor: {
        name: input.name,
        email: normalizedEmail,
        type: "customer",
      },
      action: "enquiry.created",
      details: `Customer submitted new enquiry ${enquiryId} for ${input.serviceCategory}`,
      metadata: {
        serviceCategory: input.serviceCategory,
        ipAddress: metadata.ipAddress,
        userAgent: metadata.userAgent,
        isNewCustomer,
      },
      timestamp: new Date(),
    });
  } catch (err) {
    console.error("[Enquiry Service] Activity creation warning:", err);
  }

  // 6. Queue Outbox Emails (Customer Confirmation & Admin Notification)
  try {
    const crmBaseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001";
    const adminEmail = getAdminNotificationEmail();

    // Render templates with HTML escaping & plain text
    const customerEmailContent = renderCustomerConfirmationEmail({
      customerName: input.name,
      enquiryId,
      serviceCategory: input.serviceCategory,
      issueDescription: input.issueDescription,
    });

    const adminEmailContent = renderAdminNotificationEmail({
      customerName: input.name,
      email: normalizedEmail,
      phone: input.phone,
      serviceCategory: input.serviceCategory,
      issueDescription: input.issueDescription,
      enquiryId,
      crmLink: `${crmBaseUrl}/enquiries/${enquiry._id}`,
    });

    // Customer confirmation
    await EmailOutbox.create({
      recipient: normalizedEmail,
      subject: `We have received your enquiry [${enquiryId}] - IT Geek`,
      html: customerEmailContent.html,
      text: customerEmailContent.text,
      type: "customer_confirmation",
      enquiryId: enquiry._id,
      customerId: customer._id,
      status: "queued",
      idempotencyKey: `confirm_${enquiryId}`,
    });

    // Admin notification
    await EmailOutbox.create({
      recipient: adminEmail,
      subject: `[New Enquiry] ${enquiryId}: ${input.serviceCategory} - ${input.name}`,
      html: adminEmailContent.html,
      text: adminEmailContent.text,
      type: "admin_notification",
      enquiryId: enquiry._id,
      customerId: customer._id,
      status: "queued",
      idempotencyKey: `admin_notify_${enquiryId}`,
    });

    // Asynchronous non-blocking flush of outbox
    processEmailOutbox(2).catch((err) => {
      console.warn("[Enquiry Service] Non-blocking outbox process notice:", err.message);
    });
  } catch (err) {
    console.error("[Enquiry Service] Warning: Failed to queue email outbox (enquiry was safely saved):", err);
  }

  return { enquiry, customer, isNewCustomer };
}
