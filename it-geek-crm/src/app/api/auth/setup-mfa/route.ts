import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";
import { Setting } from "@/models/Setting";
import { Session } from "@/models/Session";
import { Activity } from "@/models/Activity";
import { initialSetupMfaVerifySchema } from "@/validations/auth.validation";
import { verifyTotpToken } from "@/lib/totp";
import { hashToken } from "@/lib/security";
import { markSessionMfaVerified } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();

    const body = await req.json();
    const parsed = initialSetupMfaVerifySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { tempToken, totpCode } = parsed.data;

    // 1. Locate session
    const tokenHash = hashToken(tempToken);
    const session = await Session.findOne({
      tokenHash,
      revoked: false,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      return NextResponse.json(
        { error: "Invalid or expired setup session. Please refresh and try again." },
        { status: 401 }
      );
    }

    // 2. Locate user
    const user = await User.findById(session.userId);
    if (!user || user.role !== "Superadmin") {
      return NextResponse.json(
        { error: "Only Superadmin accounts can complete initial setup." },
        { status: 403 }
      );
    }

    if (!user.mfaSecretEncrypted) {
      return NextResponse.json(
        { error: "MFA credentials not found on user profile." },
        { status: 400 }
      );
    }

    // 3. Verify TOTP code against encrypted secret
    const isValid = verifyTotpToken(totpCode, user.mfaSecretEncrypted);
    if (!isValid) {
      return NextResponse.json(
        {
          error:
            "Invalid 6-digit verification code. Please check your authenticator application time sync and try again.",
        },
        { status: 400 }
      );
    }

    // 4. Enable MFA on user profile
    await User.updateOne(
      { _id: user._id },
      { $set: { mfaEnabled: true, lastLoginAt: new Date() } }
    );

    // 5. Permanently mark setup as completed in Settings collection
    await Setting.findOneAndUpdate(
      { _id: "app_settings" },
      {
        $set: {
          "security.initialSetupCompleted": true,
          "security.setupCompletedAt": new Date(),
        },
      },
      { upsert: true }
    );

    // 6. Mark current session as MFA verified
    await markSessionMfaVerified(tempToken);

    // 7. Log audit activity
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";
    const userAgent = req.headers.get("user-agent") || undefined;

    await Activity.create({
      action: "Initial Setup Completed",
      details: `First-time Superadmin initial setup and MFA enrollment completed successfully for ${user.email}.`,
      actor: {
        userId: user._id,
        name: user.name,
        email: user.email,
        type: "user",
      },
      metadata: { mfaEnrolled: true, setupCompleted: true, clientIp, userAgent },
    });

    console.log(`[Initial Setup] Completed successfully for ${user.email}`);

    return NextResponse.json({
      success: true,
      message:
        "Initial Superadmin setup and MFA enrollment completed successfully.",
    });
  } catch (err: any) {
    console.error("[Setup MFA Verify Error]:", err);
    return NextResponse.json(
      { error: "Internal server error during MFA enrollment verification" },
      { status: 500 }
    );
  }
}
