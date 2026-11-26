import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";
import { mfaRecoverySchema } from "@/validations/auth.validation";
import { markSessionMfaVerified } from "@/lib/session";
import { hashToken } from "@/lib/security";
import { Session } from "@/models/Session";

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();

    const body = await req.json();
    const parsed = mfaRecoverySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { recoveryCode, tempToken } = parsed.data;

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

    const cleanCode = recoveryCode.trim().toUpperCase();
    const codeHash = hashToken(cleanCode);

    // Look for matching unused recovery code
    const matchingCodeIndex = user.mfaRecoveryCodes.findIndex(
      (rc) => rc.codeHash === codeHash && !rc.used
    );

    if (matchingCodeIndex === -1) {
      return NextResponse.json(
        { error: "Invalid or already used recovery code." },
        { status: 400 }
      );
    }

    // Mark code as used
    user.mfaRecoveryCodes[matchingCodeIndex].used = true;
    user.mfaRecoveryCodes[matchingCodeIndex].usedAt = new Date();
    await user.save();

    // Mark session as MFA verified
    await markSessionMfaVerified(tempToken);
    await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

    console.log(`[MFA Recovery] User ${user.email} successfully authenticated using recovery code.`);

    return NextResponse.json({
      success: true,
      message: "Recovery code accepted. MFA verified for current session.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err: any) {
    console.error("[MFA Recovery Error]:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
