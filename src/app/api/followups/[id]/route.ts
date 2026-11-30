import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { completeFollowup } from "@/services/followup.service";
import { Followup } from "@/models/Followup";
import { Activity } from "@/models/Activity";
import { followupUpdateSchema } from "@/validations";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth("followups.update");
    const { id } = await params;
    const body = await req.json();

    if (body.action === "complete") {
      const followup = await completeFollowup(id, {
        userId: auth.user._id,
        name: auth.user.name,
        email: auth.user.email,
      });
      if (!followup) {
        return NextResponse.json({ error: "Follow-up not found" }, { status: 404 });
      }
      return NextResponse.json({ success: true, followup });
    }

    const parsed = followupUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const followup = await Followup.findById(id);
    if (!followup) {
      return NextResponse.json({ error: "Follow-up not found" }, { status: 404 });
    }

    const { status, dueDate, notes, rescheduledReason } = parsed.data;

    if (status) followup.status = status;
    if (notes !== undefined) followup.notes = notes;
    if (dueDate) {
      followup.rescheduledAt = new Date();
      followup.rescheduledReason = rescheduledReason || "Rescheduled by staff";
      followup.dueDate = new Date(dueDate);
      followup.status = "rescheduled";
    }

    await followup.save();

    await Activity.create({
      enquiry: followup.enquiry,
      customer: followup.customer,
      actor: {
        userId: auth.user._id,
        name: auth.user.name,
        email: auth.user.email,
        type: "user",
      },
      action: "followup.updated",
      details: `${auth.user.name} updated follow-up status to '${followup.status}'`,
      metadata: { followupId: followup._id },
      timestamp: new Date(),
    });

    return NextResponse.json({ success: true, followup });
  } catch (err: any) {
    const status = err.message?.startsWith("FORBIDDEN")
      ? 403
      : err.message?.startsWith("UNAUTHORIZED") || err.message?.startsWith("MFA_REQUIRED")
      ? 401
      : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
