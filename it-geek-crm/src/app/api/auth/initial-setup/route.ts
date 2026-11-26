import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";
import { Setting } from "@/models/Setting";
import { Activity } from "@/models/Activity";
import { initialSetupSchema } from "@/validations/auth.validation";
import {
  hashPassword,
  hashToken,
  generateRecoveryCodes,
} from "@/lib/security";
import { generateTotpSecret, generateQrCodeDataUrl } from "@/lib/totp";
import { ALL_PERMISSIONS } from "@/types/constants";
import { createSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();

    // 1. Check permanent setup indicator in settings
    const setting = await Setting.findById("app_settings").lean();
    if (setting?.security?.initialSetupCompleted) {
      return NextResponse.json(
        {
          error:
            "Initial setup has already been completed. Registration is permanently disabled.",
        },
        { status: 403 }
      );
    }

    // 2. Check if a Superadmin already exists
    const existingSuperadmin = await User.findOne({ role: "Superadmin" });
    if (existingSuperadmin) {
      // Permanently lock setup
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

      return NextResponse.json(
        {
          error:
            "A Superadmin account already exists. Registration is disabled.",
        },
        { status: 403 }
      );
    }

    // 3. Validate request payload
    const body = await req.json();
    const parsed = initialSetupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { name, email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();

    // 4. Check if email is already in use
    const emailInUse = await User.findOne({ email: normalizedEmail });
    if (emailInUse) {
      return NextResponse.json(
        { error: "An account with this email address already exists." },
        { status: 400 }
      );
    }

    // 5. Hash password with Argon2id
    const passwordHash = await hashPassword(password);

    // 6. Generate TOTP secret and recovery codes
    const { secretBase32, encryptedSecret, otpauthUri } =
      generateTotpSecret(normalizedEmail);
    const qrCodeDataUrl = await generateQrCodeDataUrl(otpauthUri);

    const plainRecoveryCodes = generateRecoveryCodes(8);
    const mfaRecoveryCodes = plainRecoveryCodes.map((code) => ({
      codeHash: hashToken(code),
      used: false,
    }));

    // 7. Atomic creation protected by unique partial index { role: "Superadmin" }
    let superadmin;
    try {
      superadmin = await User.create({
        name,
        email: normalizedEmail,
        passwordHash,
        role: "Superadmin",
        customPermissions: [...ALL_PERMISSIONS],
        isActive: true,
        mfaEnabled: false, // Becomes true after successful MFA enrollment verification
        mfaSecretEncrypted: encryptedSecret,
        mfaRecoveryCodes,
      });
    } catch (createErr: any) {
      // Catch MongoDB unique index collision error 11000
      if (createErr.code === 11000) {
        return NextResponse.json(
          {
            error:
              "A Superadmin account has already been registered or is currently being created. Further registration is disabled.",
          },
          { status: 403 }
        );
      }
      throw createErr;
    }

    // 8. Create temporary setup session token for MFA verification step
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";
    const userAgent = req.headers.get("user-agent") || undefined;

    const sessionToken = await createSession(
      superadmin._id,
      false,
      clientIp,
      userAgent
    );

    // 9. Record Activity log
    await Activity.create({
      action: "Superadmin Registered",
      details: `First-time Superadmin account registered: ${superadmin.email}. Pending MFA enrollment.`,
      actor: {
        userId: superadmin._id,
        name: superadmin.name,
        email: superadmin.email,
        type: "user",
      },
      metadata: { initialRegistration: true, clientIp, userAgent },
    });

    console.log(
      `[Initial Setup] Superadmin account created: ${superadmin.email}. Pending MFA verification.`
    );

    return NextResponse.json({
      success: true,
      message:
        "Superadmin registered successfully. Please complete MFA enrollment to finalize setup.",
      tempToken: sessionToken,
      user: {
        id: superadmin._id,
        name: superadmin.name,
        email: superadmin.email,
        role: superadmin.role,
      },
      mfa: {
        secretBase32,
        otpauthUri,
        qrCodeDataUrl,
        recoveryCodes: plainRecoveryCodes,
      },
    });
  } catch (err: any) {
    console.error("[Initial Setup Error]:", err);
    return NextResponse.json(
      { error: "Internal server error during initial setup" },
      { status: 500 }
    );
  }
}
