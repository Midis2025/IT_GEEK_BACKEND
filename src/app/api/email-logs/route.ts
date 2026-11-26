import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { EmailLog } from "@/models/EmailLog";
import { EmailOutbox } from "@/models/EmailOutbox";

export async function GET(req: NextRequest) {
  try {
    await requireAuth("emails.view");
    await connectToDatabase();

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "15")));
    const skip = (page - 1) * limit;

    const search = searchParams.get("search")?.trim();
    const status = searchParams.get("status")?.trim();

    const query: Record<string, any> = {};

    if (search) {
      const searchRegex = new RegExp(search, "i");
      query.$or = [
        { recipient: searchRegex },
        { subject: searchRegex },
        { resendEmailId: searchRegex },
      ];
    }

    if (status && status !== "all") {
      query.status = status;
    }

    const [logs, total, queuedOutbox] = await Promise.all([
      EmailLog.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("enquiryRef", "enquiryId serviceCategory customerName")
        .lean(),
      EmailLog.countDocuments(query),
      EmailOutbox.find({ status: { $in: ["queued", "processing", "failed"] } })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
    ]);

    return NextResponse.json({
      success: true,
      logs,
      queuedOutbox,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err: any) {
    const status = err.message?.startsWith("FORBIDDEN")
      ? 403
      : err.message?.startsWith("UNAUTHORIZED")
      ? 401
      : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
