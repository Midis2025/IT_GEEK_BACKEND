import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Enquiry } from "@/models/Enquiry";
import { Activity } from "@/models/Activity";
import { internalNoteSchema } from "@/validations/enquiry.validation";

export async function POST(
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
    const parsed = internalNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { note } = parsed.data;

    enquiry.internalNotes.push({
      note,
      author: auth.user._id,
      authorName: auth.user.name,
      createdAt: new Date(),
    });

    await enquiry.save();

    await Activity.create({
      enquiry: enquiry._id,
      customer: enquiry.customer,
      actor: {
        userId: auth.user._id,
        name: auth.user.name,
        email: auth.user.email,
        type: "user",
      },
      action: "enquiry.note_added",
      details: `${auth.user.name} added an internal note`,
      metadata: { notePreview: note.substring(0, 100) },
    });

    return NextResponse.json({
      success: true,
      message: "Internal note added successfully",
      internalNotes: enquiry.internalNotes,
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
