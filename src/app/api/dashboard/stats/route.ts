import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getDashboardData } from "@/services/dashboard.service";

export async function GET(req: NextRequest) {
  try {
    await requireAuth("enquiries.view");

    const { searchParams } = new URL(req.url);
    const range = searchParams.get("range") || "all";

    const filter: { startDate?: Date; endDate?: Date } = {};
    const now = new Date();

    if (range === "today") {
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      filter.startDate = todayStart;
    } else if (range === "7d") {
      filter.startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    } else if (range === "30d") {
      filter.startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    } else if (range === "3m") {
      filter.startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    }

    const data = await getDashboardData(filter);
    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    const status = err.message?.startsWith("FORBIDDEN")
      ? 403
      : err.message?.startsWith("UNAUTHORIZED") || err.message?.startsWith("MFA_REQUIRED")
      ? 401
      : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
