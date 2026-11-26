import { NextResponse } from "next/server";
import { revokeCurrentSession } from "@/lib/session";

export async function POST() {
  await revokeCurrentSession();
  return NextResponse.json({ success: true, message: "Logged out successfully" });
}
