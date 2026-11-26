import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";

export async function GET() {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  return NextResponse.json({
    authenticated: true,
    user: {
      id: auth.user._id,
      name: auth.user.name,
      email: auth.user.email,
      role: auth.user.role,
      isActive: auth.user.isActive,
      mfaEnabled: auth.user.mfaEnabled,
      mfaVerified: auth.mfaVerified,
      permissions: auth.permissions,
      lastLoginAt: auth.user.lastLoginAt,
    },
  });
}
