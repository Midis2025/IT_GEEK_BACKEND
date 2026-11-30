import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Enquiry } from "@/models/Enquiry";
import { Customer } from "@/models/Customer";
import { Activity } from "@/models/Activity";
import { Followup } from "@/models/Followup";
import { EmailLog } from "@/models/EmailLog";
import { enquiryUpdateSchema, internalNoteSchema } from "@/validations/enquiry.validation";
import mongoose from "mongoose";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth("enquiries.view");
    await connectToDatabase();
    const { id } = await params;

    const enquiry = await Enquiry.findById(id)
      .populate("customer")
      .populate("assignedTo", "name email role")
      .lean();

    if (!enquiry) {
      return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
    }

    const [activities, followups, emailLogs] = await Promise.all([
      Activity.find({ enquiry: enquiry._id }).sort({ timestamp: -1 }).lean(),
      Followup.find({ enquiry: enquiry._id })
        .populate("assignedTo", "name email")
        .sort({ dueDate: 1 })
        .lean(),
      EmailLog.find({ enquiryRef: enquiry._id }).sort({ createdAt: -1 }).lean(),
    ]);

    return NextResponse.json({
      success: true,
      enquiry,
      activities,
      followups,
      emailLogs,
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

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth("enquiries.update");
    await connectToDatabase();
    const { id } = await params;

    const enquiry = await Enquiry.findById(id);
    if (!enquiry) {
      return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = enquiryUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { status, priority, assignedTo } = parsed.data;

    // Track status change
    if (status && status !== enquiry.status) {
      const oldStatus = enquiry.status;
      enquiry.status = status;
      await Activity.create({
        enquiry: enquiry._id,
        customer: enquiry.customer,
        actor: {
          userId: auth.user._id,
          name: auth.user.name,
          email: auth.user.email,
          type: "user",
        },
        action: "enquiry.status_changed",
        details: `${auth.user.name} changed status from '${oldStatus}' to '${status}'`,
        metadata: { oldStatus, newStatus: status },
      });
    }

    // Track priority change
    if (priority && priority !== enquiry.priority) {
      const oldPriority = enquiry.priority;
      enquiry.priority = priority;
      await Activity.create({
        enquiry: enquiry._id,
        customer: enquiry.customer,
        actor: {
          userId: auth.user._id,
          name: auth.user.name,
          email: auth.user.email,
          type: "user",
        },
        action: "enquiry.priority_changed",
        details: `${auth.user.name} changed priority from '${oldPriority}' to '${priority}'`,
        metadata: { oldPriority, newPriority: priority },
      });
    }

    // Track assignment change
    if (assignedTo !== undefined) {
      const newAssignedId = assignedTo ? new mongoose.Types.ObjectId(assignedTo) : undefined;
      const oldAssignedId = enquiry.assignedTo ? String(enquiry.assignedTo) : null;
      if (String(newAssignedId) !== oldAssignedId) {
        enquiry.assignedTo = newAssignedId;
        await Activity.create({
          enquiry: enquiry._id,
          customer: enquiry.customer,
          actor: {
            userId: auth.user._id,
            name: auth.user.name,
            email: auth.user.email,
            type: "user",
          },
          action: "enquiry.assigned",
          details: `${auth.user.name} updated assigned technician`,
          metadata: { assignedTo: newAssignedId },
        });
      }
    }

    await enquiry.save();

    return NextResponse.json({
      success: true,
      message: "Enquiry updated successfully",
      enquiry,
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
