import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Invitation } from "@/models/Invitation";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth("users.invite");
    await connectToDatabase();
    const { id } = await params;

    const invitation = await Invitation.findById(id);
    if (!invitation) {
      return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
    }

    invitation.status = "revoked";
    await invitation.save();

    return NextResponse.json({
      success: true,
      message: "Invitation revoked successfully",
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
