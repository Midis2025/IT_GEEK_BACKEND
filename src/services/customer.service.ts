import { Customer, ICustomer } from "../models/Customer";
import { Enquiry } from "../models/Enquiry";
import { Activity } from "../models/Activity";
import { EmailLog } from "../models/EmailLog";
import { connectToDatabase } from "../lib/mongodb";
import mongoose from "mongoose";

export interface CustomerQueryParams {
  search?: string;
  page?: number;
  limit?: number;
}

export async function listCustomers(params: CustomerQueryParams = {}) {
  await connectToDatabase();
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(50, Math.max(1, params.limit || 10));
  const skip = (page - 1) * limit;

  const query: Record<string, any> = {};
  if (params.search?.trim()) {
    const searchRegex = new RegExp(params.search.trim(), "i");
    query.$or = [
      { name: searchRegex },
      { email: searchRegex },
      { phone: searchRegex },
    ];
  }

  const [customers, total] = await Promise.all([
    Customer.find(query).sort({ lastEnquiryDate: -1 }).skip(skip).limit(limit).lean(),
    Customer.countDocuments(query),
  ]);

  return {
    customers,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getCustomerDetail(customerId: string) {
  await connectToDatabase();
  const customer = await Customer.findById(customerId).lean();
  if (!customer) return null;

  const [enquiries, activities, emailLogs] = await Promise.all([
    Enquiry.find({ customer: customer._id }).sort({ createdAt: -1 }).lean(),
    Activity.find({ customer: customer._id }).sort({ timestamp: -1 }).limit(20).lean(),
    EmailLog.find({
      $or: [
        { customerRef: customer._id },
        { customerId: customer._id },
        { recipient: customer.normalizedEmail },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
  ]);

  const openEnquiries = enquiries.filter(
    (e) => !["Resolved", "Closed", "Spam"].includes(e.status)
  );
  const resolvedEnquiries = enquiries.filter(
    (e) => ["Resolved", "Closed"].includes(e.status)
  );

  return {
    customer,
    openEnquiries,
    resolvedEnquiries,
    allEnquiries: enquiries,
    activities,
    emailLogs,
  };
}

export async function updateCustomer(
  customerId: string,
  updates: Partial<ICustomer>,
  actor: { userId: mongoose.Types.ObjectId; name: string; email: string }
) {
  await connectToDatabase();
  const customer = await Customer.findById(customerId);
  if (!customer) return null;

  if (updates.name) customer.name = updates.name.trim();
  if (updates.phone !== undefined) customer.phone = updates.phone?.trim() || undefined;
  if (updates.customerNotes !== undefined) customer.customerNotes = updates.customerNotes;
  if (updates.tags) customer.tags = updates.tags;

  await customer.save();

  await Activity.create({
    customer: customer._id,
    actor: {
      userId: actor.userId,
      name: actor.name,
      email: actor.email,
      type: "user",
    },
    action: "customer.updated",
    details: `${actor.name} updated customer details for ${customer.name}`,
    timestamp: new Date(),
  });

  return customer;
}
