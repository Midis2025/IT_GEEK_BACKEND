import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";
import { mfaVerifySchema } from "@/validations/auth.validation";
import { verifyTotpToken } from "@/lib/totp";
import { markSessionMfaVerified } from "@/lib/session";
import { hashToken } from "@/lib/security";
import { Session } from "@/models/Session";

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();

    const body = await req.json();
    const parsed = mfaVerifySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { token, tempToken } = parsed.data;

    // Verify session
    const tokenHash = hashToken(tempToken);
    const session = await Session.findOne({
      tokenHash,
      revoked: false,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      return NextResponse.json(
        { error: "Invalid or expired login session. Please sign in again." },
        { status: 401 }
      );
    }

    const user = await User.findById(session.userId);
    if (!user || !user.isActive) {
      return NextResponse.json({ error: "User account is unavailable." }, { status: 401 });
    }

    if (!user.mfaSecretEncrypted) {
      return NextResponse.json({ error: "MFA is not configured for this account." }, { status: 400 });
    }

    // Verify TOTP code
    const isValid = verifyTotpToken(token, user.mfaSecretEncrypted);
    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid authenticator code. Please check your time synchronization and try again." },
        { status: 400 }
      );
    }

    // Mark session as MFA verified
    await markSessionMfaVerified(tempToken);
    await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

    return NextResponse.json({
      success: true,
      message: "MFA verification successful",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err: any) {
    console.error("[MFA Verify Error]:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
