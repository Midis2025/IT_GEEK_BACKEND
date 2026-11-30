import { NextRequest, NextResponse } from "next/server";
import { processEmailOutbox } from "@/services/email.service";
import crypto from "crypto";

/**
 * Worker endpoint to process queued email outbox
 * Protected by dedicated CRON_SECRET bearer token
 */
export async function POST(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;

    // Fail closed if CRON_SECRET is not configured or empty
    if (!cronSecret || cronSecret.trim() === "") {
      console.error("[Email Worker] Access denied: CRON_SECRET is not configured on the server.");
      return NextResponse.json(
        { error: "UNAUTHORIZED: Worker authorization is not configured" },
        { status: 401 }
      );
    }

    const authHeader = req.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "UNAUTHORIZED: Authorization Bearer token required" },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7).trim();
    const tokenBuffer = Buffer.from(token);
    const secretBuffer = Buffer.from(cronSecret.trim());

    // Constant-time comparison to prevent timing attacks
    if (
      tokenBuffer.length !== secretBuffer.length ||
      !crypto.timingSafeEqual(tokenBuffer, secretBuffer)
    ) {
      return NextResponse.json(
        { error: "UNAUTHORIZED: Invalid worker authorization token" },
        { status: 401 }
      );
    }

    // Process up to 20 queued emails (preserving existing batch limit)
    const result = await processEmailOutbox(20);
    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    console.error("[Email Worker Error]:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
