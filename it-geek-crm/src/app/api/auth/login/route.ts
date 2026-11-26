import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";
import { loginSchema } from "@/validations/auth.validation";
import { verifyPassword, generateRandomToken } from "@/lib/security";
import { createSession } from "@/lib/session";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();

    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";
    const userAgent = req.headers.get("user-agent") || undefined;

    // Apply login rate limiting (5 attempts per 15 minutes)
    const rateLimit = checkRateLimit(`login:${clientIp}`, 5, 15 * 60);
    if (!rateLimit.success) {
      return NextResponse.json(
        {
          error: `Too many login attempts. Please try again in ${rateLimit.resetSeconds} seconds.`,
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid email or password format", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;

    // Find active user
    const user = await User.findOne({ email });
    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    // Verify Argon2id / bcrypt password
    const passwordMatch = await verifyPassword(password, user.passwordHash);
    if (!passwordMatch) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    // Check if user requires MFA (Mandatory for Superadmin or if enabled)
    const requiresMfa = user.mfaEnabled || user.role === "Superadmin";

    if (requiresMfa) {
      // Create session with mfaVerified = false
      const sessionToken = await createSession(user._id, false, clientIp, userAgent);

      return NextResponse.json({
        success: true,
        mfaRequired: true,
        tempToken: sessionToken,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    }

    // Standard session for non-MFA users
    await createSession(user._id, true, clientIp, userAgent);
    await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

    return NextResponse.json({
      success: true,
      mfaRequired: false,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err: any) {
    console.error("[Login Error]:", err);
    return NextResponse.json(
      { error: "Internal server error during login" },
      { status: 500 }
    );
  }
}
