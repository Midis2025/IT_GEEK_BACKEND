import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { publicEnquirySubmissionSchema } from "@/validations/enquiry.validation";
import { processPublicEnquiry } from "@/services/enquiry.service";
import { checkRateLimit } from "@/lib/rate-limit";

const ALLOWED_ORIGINS = [
  process.env.NEXT_PUBLIC_WEBSITE_URL,
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:3001",
  "http://127.0.0.1:3001",
  "https://itgeek.com.au",
  "https://www.itgeek.com.au",
].filter(Boolean) as string[];

function isOriginAllowed(origin: string): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.some((allowed) => allowed === origin || allowed === "*")) return true;
  // Allow any localhost / 127.0.0.1 development port
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  return false;
}

function getCorsHeaders(req: NextRequest) {
  const origin = req.headers.get("origin") || "";
  const allowed = isOriginAllowed(origin);

  return {
    "Access-Control-Allow-Origin": allowed ? origin : ALLOWED_ORIGINS[0] || "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Idempotency-Key, Authorization",
    "Access-Control-Max-Age": "86400",
  };
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(req),
  });
}

export async function POST(req: NextRequest) {
  const corsHeaders = getCorsHeaders(req);

  try {
    // 1. IP Rate Limiting (max 10 submissions per 10 minutes per IP)
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";
    const userAgent = req.headers.get("user-agent") || undefined;

    const rateLimit = checkRateLimit(`public_enquiry:${clientIp}`, 10, 10 * 60);
    if (!rateLimit.success) {
      return NextResponse.json(
        {
          error: `Too many submissions. Please wait ${rateLimit.resetSeconds} seconds before trying again.`,
        },
        { status: 429, headers: corsHeaders }
      );
    }

    // 2. Request body size & JSON validation
    let rawBody: any;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload" },
        { status: 400, headers: corsHeaders }
      );
    }

    // Header idempotency fallback
    const headerIdempotencyKey = req.headers.get("x-idempotency-key");
    if (!rawBody.idempotencyKey && headerIdempotencyKey) {
      rawBody.idempotencyKey = headerIdempotencyKey;
    }

    // 3. Schema validation with Zod
    const parsed = publicEnquirySubmissionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed. Please review your input.",
          details: parsed.error.flatten(),
        },
        { status: 422, headers: corsHeaders }
      );
    }

    await connectToDatabase();

    // 4. Process enquiry, customer matching & outbox queueing
    const { enquiry, customer, isNewCustomer } = await processPublicEnquiry(
      parsed.data,
      { ipAddress: clientIp, userAgent }
    );

    return NextResponse.json(
      {
        success: true,
        message: "Thank you! Your enquiry has been received. A specialist will get back to you shortly.",
        enquiry: {
          enquiryId: enquiry.enquiryId,
          serviceCategory: enquiry.serviceCategory,
          createdAt: enquiry.createdAt,
        },
      },
      { status: 201, headers: corsHeaders }
    );
  } catch (err: any) {
    console.error("[Public Enquiry API Error]:", err);
    return NextResponse.json(
      {
        error: "We could not process your enquiry at this moment. Please try again or call us directly.",
      },
      { status: 500, headers: corsHeaders }
    );
  }
}
