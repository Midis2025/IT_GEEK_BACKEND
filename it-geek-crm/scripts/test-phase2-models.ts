import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import { connectToDatabase, disconnectDatabase } from "../src/lib/mongodb";
import { Customer } from "../src/models/Customer";
import { Enquiry } from "../src/models/Enquiry";
import { getNextSequence, Counter } from "../src/models/Counter";
import { Activity } from "../src/models/Activity";

async function run() {
  console.log("=== Testing Phase 2 Models & Atomic Counter ===");
  try {
    await connectToDatabase();

    // Test Atomic Counter
    const id1 = await getNextSequence("test_enquiry");
    const id2 = await getNextSequence("test_enquiry");
    console.log(`Generated IDs: ${id1}, ${id2}`);
    if (!id1.startsWith("ITG-") || !id2.startsWith("ITG-") || id1 === id2) {
      throw new Error(`Atomic counter check failed! Got ${id1} and ${id2}`);
    }
    console.log("Atomic Counter test: PASSED");

    // Test Customer Model
    const testEmail = `test_customer_${Date.now()}@example.com`;
    const customer = await Customer.create({
      name: "John Doe",
      email: testEmail,
      normalizedEmail: testEmail.toLowerCase(),
      phone: "0412 345 678",
      totalEnquiries: 1,
    });
    console.log(`Created test customer: ${customer.name} (${customer._id})`);

    // Verify duplicate normalized email throws error
    let dupFailed = false;
    try {
      await Customer.create({
        name: "Duplicate John",
        email: testEmail.toUpperCase(),
        normalizedEmail: testEmail.toLowerCase(),
      });
    } catch {
      dupFailed = true;
    }
    if (!dupFailed) {
      throw new Error("Duplicate customer email did not trigger unique constraint error!");
    }
    console.log("Customer unique constraint test: PASSED");

    // Test Enquiry Model
    const enquiryId = await getNextSequence("enquiry");
    const enquiry = await Enquiry.create({
      enquiryId,
      customer: customer._id,
      customerName: customer.name,
      email: customer.email,
      normalizedEmail: customer.normalizedEmail,
      phone: customer.phone,
      serviceCategory: "Microsoft 365 help",
      issueDescription: "Outlook password prompt issue on Windows 11 workstation",
      status: "New",
      priority: "Medium",
    });
    console.log(`Created test enquiry: ${enquiry.enquiryId}`);

    // Test Activity Model
    const activity = await Activity.create({
      enquiry: enquiry._id,
      customer: customer._id,
      actor: {
        name: "Public Submission",
        email: customer.email,
        type: "customer",
      },
      action: "enquiry.created",
      details: `New enquiry ${enquiry.enquiryId} submitted for service Microsoft 365 help`,
    });
    console.log(`Created activity record: ${activity.action} (${activity._id})`);

    // Cleanup test records
    await Activity.deleteOne({ _id: activity._id });
    await Enquiry.deleteOne({ _id: enquiry._id });
    await Customer.deleteOne({ _id: customer._id });
    await Counter.deleteOne({ _id: `test_enquiry_${new Date().getFullYear()}` });
    console.log("Cleaned up test records.");

    console.log("=== Phase 2 Validation: ALL TESTS PASSED ===");
  } catch (err) {
    console.error("Phase 2 test FAILED:", err);
    process.exit(1);
  } finally {
    await disconnectDatabase();
    process.exit(0);
  }
}

run();
