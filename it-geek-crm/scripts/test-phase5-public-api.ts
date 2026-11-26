import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import { connectToDatabase, disconnectDatabase } from "../src/lib/mongodb";
import { Customer } from "../src/models/Customer";
import { Enquiry } from "../src/models/Enquiry";
import { Activity } from "../src/models/Activity";
import { EmailOutbox } from "../src/models/EmailOutbox";
import { processPublicEnquiry } from "../src/services/enquiry.service";
import { publicEnquirySubmissionSchema } from "../src/validations/enquiry.validation";

async function run() {
  console.log("=== Testing Phase 5 Public Enquiry API & Phase 6 Customer Auto-Management ===");
  try {
    await connectToDatabase();

    const timestamp = Date.now();
    const testEmail = `lead_${timestamp}@outlook.com.au`;

    // 1. Test Zod Validation Rules
    console.log("Testing validation rules...");
    const missingName = publicEnquirySubmissionSchema.safeParse({
      name: "",
      email: testEmail,
      serviceCategory: "Microsoft 365 help",
      issueDescription: "Valid issue description",
    });
    if (missingName.success) throw new Error("Validation accepted missing name!");

    const invalidEmail = publicEnquirySubmissionSchema.safeParse({
      name: "Alice",
      email: "not-an-email",
      serviceCategory: "Microsoft 365 help",
      issueDescription: "Valid issue description",
    });
    if (invalidEmail.success) throw new Error("Validation accepted invalid email!");

    const invalidService = publicEnquirySubmissionSchema.safeParse({
      name: "Alice",
      email: testEmail,
      serviceCategory: "Invalid Service Value",
      issueDescription: "Valid issue description",
    });
    if (invalidService.success) throw new Error("Validation accepted invalid service category!");
    console.log("Zod validation rules test: PASSED");

    // 2. Test First Enquiry (Creates Customer)
    const idempotencyKey1 = `test_key_1_${timestamp}`;
    const result1 = await processPublicEnquiry({
      name: "Alice Cooper",
      email: testEmail,
      phone: "0412 345 678",
      serviceCategory: "Microsoft 365 help",
      issueDescription: "Outlook is prompting for credentials in a loop.",
      idempotencyKey: idempotencyKey1,
    });

    console.log(`Enquiry 1 created: ID=${result1.enquiry.enquiryId}, CustomerId=${result1.customer._id}`);
    if (!result1.isNewCustomer || result1.customer.totalEnquiries !== 1) {
      throw new Error(`Expected new customer with totalEnquiries=1, got isNew=${result1.isNewCustomer}, total=${result1.customer.totalEnquiries}`);
    }
    console.log("Customer auto-creation on first enquiry: PASSED");

    // 3. Test Idempotency (Same key returns existing enquiry without re-incrementing)
    const resultDup = await processPublicEnquiry({
      name: "Alice Cooper",
      email: testEmail,
      serviceCategory: "Microsoft 365 help",
      issueDescription: "Outlook is prompting for credentials in a loop.",
      idempotencyKey: idempotencyKey1,
    });
    if (resultDup.enquiry.enquiryId !== result1.enquiry.enquiryId) {
      throw new Error("Idempotent submission generated a new enquiry ID!");
    }
    console.log("Idempotent replay protection: PASSED");

    // 4. Test Second Enquiry from Same Customer (Reuses customer, increments totalEnquiries)
    const result2 = await processPublicEnquiry({
      name: "Alice Cooper",
      email: testEmail.toUpperCase(), // Test case-insensitive normalization
      phone: "0412 345 678",
      serviceCategory: "Free security check",
      issueDescription: "Please perform a security check on my office laptop.",
      idempotencyKey: `test_key_2_${timestamp}`,
    });

    console.log(`Enquiry 2 created: ID=${result2.enquiry.enquiryId}, CustomerId=${result2.customer._id}`);
    if (result2.isNewCustomer || String(result2.customer._id) !== String(result1.customer._id)) {
      throw new Error("Repeat customer was not linked to existing customer record!");
    }
    if (result2.customer.totalEnquiries !== 2) {
      throw new Error(`Expected totalEnquiries=2, got ${result2.customer.totalEnquiries}`);
    }
    console.log("Existing customer reuse & count increment: PASSED");

    // 5. Verify Database Records: Outbox & Activity
    const outboxRecords = await EmailOutbox.find({ enquiryId: result1.enquiry._id });
    if (outboxRecords.length !== 2) {
      throw new Error(`Expected 2 email outbox records (confirmation + notification), found ${outboxRecords.length}`);
    }
    console.log(`Outbox records verified: ${outboxRecords.map(o => o.type).join(", ")}`);

    const activityRecords = await Activity.find({ enquiry: result1.enquiry._id });
    if (activityRecords.length === 0) {
      throw new Error("Expected activity record for enquiry creation, found none!");
    }
    console.log(`Activity logged: ${activityRecords[0].action} - ${activityRecords[0].details}`);

    // Cleanup
    await EmailOutbox.deleteMany({ enquiryId: { $in: [result1.enquiry._id, result2.enquiry._id] } });
    await Activity.deleteMany({ customer: result1.customer._id });
    await Enquiry.deleteMany({ customer: result1.customer._id });
    await Customer.deleteOne({ _id: result1.customer._id });
    console.log("Cleaned up test data.");

    console.log("=== Phase 5 & 6 Validation: ALL TESTS PASSED ===");
  } catch (err) {
    console.error("Phase 5 & 6 test FAILED:", err);
    process.exit(1);
  } finally {
    await disconnectDatabase();
    process.exit(0);
  }
}

run();
