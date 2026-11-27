import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import { connectToDatabase, disconnectDatabase } from "../src/lib/mongodb";
import { Enquiry } from "../src/models/Enquiry";
import { Customer } from "../src/models/Customer";
import { Activity } from "../src/models/Activity";
import { EmailOutbox } from "../src/models/EmailOutbox";
import { EmailLog } from "../src/models/EmailLog";

async function inspectRecords() {
  await connectToDatabase();

  const enquiryIds = [
    "ITG-2026-000022",
    "ITG-2026-000023",
    "ITG-2026-000024",
    "ITG-2026-000025",
    "ITG-2026-000026",
    "ITG-2026-000027",
    "ITG-2026-000028",
    "ITG-2026-000029",
    "ITG-2026-000030",
  ];

  console.log("=== 1. ENQUIRIES IN MONGODB ===");
  const enquiries = await Enquiry.find({ enquiryId: { $in: enquiryIds } }).lean();
  enquiries.forEach((e: any) => {
    console.log(`- [${e.enquiryId}] ${e.customerName} | Category: "${e.serviceCategory}" | Phone: "${e.phone || 'N/A'}" | Status: ${e.status} | CreatedAt: ${e.createdAt}`);
  });

  console.log("\n=== 2. CUSTOMER RECORD ===");
  const customer = await Customer.findOne({ normalizedEmail: "delivered@resend.dev" }).lean();
  if (customer) {
    console.log(`- Customer ID: ${customer._id}`);
    console.log(`  Name: ${customer.name}`);
    console.log(`  Email: ${customer.email} (Normalized: ${customer.normalizedEmail})`);
    console.log(`  Total Enquiries Count: ${customer.totalEnquiries}`);
    console.log(`  Last Enquiry Date: ${customer.lastEnquiryDate}`);
  }

  console.log("\n=== 3. ACTIVITY LOGS ===");
  const activities = await Activity.find({ "metadata.serviceCategory": { $exists: true } })
    .sort({ timestamp: -1 })
    .limit(10)
    .lean();
  activities.forEach((a: any) => {
    console.log(`- Activity: ${a.action} | Details: "${a.details}" | Time: ${a.timestamp}`);
  });

  console.log("\n=== 4. EMAIL OUTBOX RECORDS ===");
  const outbox = await EmailOutbox.find({
    enquiryId: { $in: enquiries.map((e: any) => e._id) },
  }).lean();
  console.log(`Total Outbox Records Created: ${outbox.length} (Expected 18: 9 customer confirmation + 9 admin notification)`);
  outbox.forEach((o: any) => {
    console.log(`- Outbox [${o.type}] To: ${o.recipient} | Status: ${o.status} | Attempts: ${o.attempts} | ResendId: ${o.resendEmailId || 'pending/sandbox'}`);
  });

  await disconnectDatabase();
}

inspectRecords().catch(console.error);
