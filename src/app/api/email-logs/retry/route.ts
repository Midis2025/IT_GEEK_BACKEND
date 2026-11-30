import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { EmailOutbox } from "@/models/EmailOutbox";
import { processEmailOutbox } from "@/services/email.service";

export async function POST(req: NextRequest) {
  try {
    await requireAuth("emails.retry");
    await connectToDatabase();

    const body = await req.json();
    const { outboxId } = body;

    if (!outboxId) {
      return NextResponse.json({ error: "Missing outboxId" }, { status: 400 });
    }

    const outbox = await EmailOutbox.findById(outboxId);
    if (!outbox) {
      return NextResponse.json({ error: "Email outbox record not found" }, { status: 404 });
    }

    // Reset status to queued for immediate retry
    outbox.status = "queued";
    outbox.nextAttemptAt = new Date();
    outbox.lockedAt = undefined;
    await outbox.save();

    // Trigger outbox worker
    await processEmailOutbox(5);

    return NextResponse.json({
      success: true,
      message: "Email queued for immediate retry and processed",
    });
  } catch (err: any) {
    const status = err.message?.startsWith("FORBIDDEN")
      ? 403
      : err.message?.startsWith("UNAUTHORIZED") || err.message?.startsWith("MFA_REQUIRED")
      ? 401
      : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
