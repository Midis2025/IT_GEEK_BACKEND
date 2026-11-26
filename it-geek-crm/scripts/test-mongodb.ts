import dotenv from "dotenv";
import path from "path";

// Load .env.local
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import { connectToDatabase, disconnectDatabase } from "../src/lib/mongodb";

async function run() {
  console.log("=== Testing MongoDB Connection for IT Geek CRM ===");
  try {
    const mongoose = await connectToDatabase();
    console.log(`Verification: Database connection is active! Name: ${mongoose.connection.name}`);
    console.log(`Collections count: ${(await mongoose.connection.db?.listCollections().toArray())?.length || 0}`);
    console.log("MongoDB connection test PASSED successfully.");
  } catch (err) {
    console.error("MongoDB connection test FAILED:", err);
    process.exit(1);
  } finally {
    await disconnectDatabase();
    process.exit(0);
  }
}

run();
