import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Invitation } from "@/models/Invitation";
import { User } from "@/models/User";
import { EmailOutbox } from "@/models/EmailOutbox";
import { inviteEmployeeSchema } from "@/validations/auth.validation";
import { generateRandomToken, hashToken } from "@/lib/security";
import { getEmployeeInvitationEmailHtml } from "@/services/email-templates";

export async function GET() {
  try {
    await requireAuth("users.view");
    await connectToDatabase();

    const invitations = await Invitation.find()
      .populate("invitedBy", "name email")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ success: true, invitations });
  } catch (err: any) {
    const status = err.message?.startsWith("FORBIDDEN")
      ? 403
      : err.message?.startsWith("UNAUTHORIZED")
      ? 401
      : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth("users.invite");
    await connectToDatabase();

    const body = await req.json();
    const parsed = inviteEmployeeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { email, role, permissions = [] } = parsed.data;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return NextResponse.json(
        { error: "A user with this email address already exists." },
        { status: 400 }
      );
    }

    // Check if pending invitation exists
    const existingInvitation = await Invitation.findOne({
      email,
      status: "pending",
      expiresAt: { $gt: new Date() },
    });

    if (existingInvitation) {
      return NextResponse.json(
        { error: "An active invitation for this email is already pending." },
        { status: 400 }
      );
    }

    // Generate secure token and hash
    const plainToken = generateRandomToken(32);
    const tokenHash = hashToken(plainToken);
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48 hours

    const invitation = await Invitation.create({
      email,
      role,
      permissions,
      tokenHash,
      expiresAt,
      invitedBy: auth.user._id,
      status: "pending",
    });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001";
    const invitationLink = `${appUrl}/accept-invitation?token=${plainToken}`;

    // Queue invitation email in Outbox
    await EmailOutbox.create({
      recipient: email,
      subject: "You've been invited to IT Geek CRM",
      html: getEmployeeInvitationEmailHtml({
        employeeEmail: email,
        role,
        invitationLink,
        inviterName: auth.user.name,
      }),
      type: "employee_invitation",
      status: "queued",
      idempotencyKey: `invite_${invitation._id}_${Date.now()}`,
    });

    return NextResponse.json({
      success: true,
      message: `Invitation sent to ${email}`,
      invitation: {
        id: invitation._id,
        email: invitation.email,
        role: invitation.role,
        expiresAt: invitation.expiresAt,
        invitationLink, // Returned for testing / local direct copying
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
