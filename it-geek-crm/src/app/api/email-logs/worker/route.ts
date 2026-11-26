import { NextRequest, NextResponse } from "next/server";
import { processEmailOutbox } from "@/services/email.service";

/**
 * Worker endpoint to process queued email outbox
 * Can be called by cron, interval, or manually by admin
 */
export async function POST(req: NextRequest) {
  try {
    const result = await processEmailOutbox(20);
    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    console.error("[Email Worker Error]:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
