import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { listFollowups, createFollowup } from "@/services/followup.service";
import { followupCreateSchema } from "@/validations";

export async function GET(req: NextRequest) {
  try {
    await requireAuth("followups.view");
    const { searchParams } = new URL(req.url);

    const status = searchParams.get("status") || undefined;
    const assignedTo = searchParams.get("assignedTo") || undefined;
    const overdueOnly = searchParams.get("overdue") === "true";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "15");

    const result = await listFollowups({ status, assignedTo, overdueOnly, page, limit });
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

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth("followups.create");
    const body = await req.json();

    const parsed = followupCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { enquiryId, customerId, assignedTo, dueDate, notes } = parsed.data;

    const followup = await createFollowup(
      {
        enquiryId,
        customerId,
        assignedTo,
        dueDate: new Date(dueDate),
        notes,
      },
      {
        userId: auth.user._id,
        name: auth.user.name,
        email: auth.user.email,
      }
    );

    return NextResponse.json({ success: true, followup }, { status: 201 });
  } catch (err: any) {
    const status = err.message?.startsWith("FORBIDDEN")
      ? 403
      : err.message?.startsWith("UNAUTHORIZED") || err.message?.startsWith("MFA_REQUIRED")
      ? 401
      : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
