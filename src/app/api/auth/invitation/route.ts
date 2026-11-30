import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Invitation } from "@/models/Invitation";
import { User } from "@/models/User";
import { hashToken, hashPassword } from "@/lib/security";
import { acceptInvitationSchema } from "@/validations/auth.validation";

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const token = searchParams.get("token");

    if (!token) {
      return NextResponse.json({ valid: false, error: "Missing token" }, { status: 400 });
    }

    const tokenHash = hashToken(token);
    const invitation = await Invitation.findOne({
      tokenHash,
      status: "pending",
      expiresAt: { $gt: new Date() },
    });

    if (!invitation) {
      return NextResponse.json({
        valid: false,
        error: "Invitation link is invalid, expired, or has already been used.",
      });
    }

    return NextResponse.json({
      valid: true,
      email: invitation.email,
      role: invitation.role,
    });
  } catch (err: any) {
    console.error("[Verify Invitation Error]:", err);
    return NextResponse.json({ valid: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();

    const body = await req.json();
    const parsed = acceptInvitationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { token, name, password } = parsed.data;
    const tokenHash = hashToken(token);

    // Atomically claim the pending invitation to guarantee single-use and prevent concurrent acceptance races
    const invitation = await Invitation.findOneAndUpdate(
      {
        tokenHash,
        status: "pending",
        expiresAt: { $gt: new Date() },
      },
      {
        $set: {
          status: "accepted",
          acceptedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!invitation) {
      return NextResponse.json(
        { error: "Invitation is invalid, expired, or has already been accepted." },
        { status: 400 }
      );
    }

    // Hash password with Argon2id
    const passwordHash = await hashPassword(password);

    // Create active user
    let newUser;
    try {
      newUser = await User.create({
        name,
        email: invitation.email,
        passwordHash,
        role: invitation.role,
        customPermissions: invitation.permissions || [],
        isActive: true,
        invitedBy: invitation.invitedBy,
      });
    } catch (createErr: any) {
      // Revert invitation status if user creation fails
      await Invitation.updateOne(
        { _id: invitation._id },
        { $set: { status: "pending", acceptedAt: undefined } }
      );
      if (createErr.code === 11000) {
        return NextResponse.json(
          { error: "An account with this email address already exists." },
          { status: 400 }
        );
      }
      throw createErr;
    }

    console.log(`[Invitation] Account activated for ${newUser.email} (${newUser.role})`);

    return NextResponse.json({
      success: true,
      message: "Account created and activated successfully! You may now sign in.",
    });
  } catch (err: any) {
    console.error("[Accept Invitation Error]:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
