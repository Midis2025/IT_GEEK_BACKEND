import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { listCustomers } from "@/services/customer.service";

export async function GET(req: NextRequest) {
  try {
    await requireAuth("customers.view");
    const { searchParams } = new URL(req.url);

    const search = searchParams.get("search") || undefined;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "15");

    const result = await listCustomers({ search, page, limit });
    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    const status = err.message?.startsWith("FORBIDDEN")
      ? 403
      : err.message?.startsWith("UNAUTHORIZED") || err.message?.startsWith("MFA_REQUIRED")
      ? 401
      : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
