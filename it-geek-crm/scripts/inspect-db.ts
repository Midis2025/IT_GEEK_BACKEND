import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(__dirname, "../.env.local") });
import mongoose from "mongoose";

async function checkDb() {
  await mongoose.connect(process.env.MONGODB_URI as string);
  const db = mongoose.connection.db!;
  const users = await db.collection("users").find({}).toArray();
  const settings = await db.collection("settings").find({}).toArray();
  console.log("=== DB AUDIT RESULTS ===");
  console.log("Total users in DB:", users.length);
  users.forEach((u) =>
    console.log(`- User: ${u.email} | Role: ${u.role} | Active: ${u.isActive} | MFA: ${u.mfaEnabled}`)
  );
  console.log("Settings count:", settings.length);
  if (settings.length > 0) {
    console.log("app_settings security:", settings[0].security);
  }
  await mongoose.disconnect();
}

checkDb().catch(console.error);
