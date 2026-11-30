import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";
import { ROLES, ALL_PERMISSIONS } from "@/types/constants";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth("users.update");
    await connectToDatabase();
    const { id } = await params;

    const targetUser = await User.findById(id);
    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Prevent non-superadmins from modifying Superadmin accounts
    if (targetUser.role === "Superadmin" && auth.user.role !== "Superadmin") {
      return NextResponse.json(
        { error: "Only Superadmins can modify Superadmin accounts." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { role, customPermissions, isActive } = body;

    if (role !== undefined) {
      if (!ROLES.includes(role)) {
        return NextResponse.json({ error: "Invalid role specified" }, { status: 400 });
      }
      // Only Superadmin can grant Superadmin role
      if (role === "Superadmin" && auth.user.role !== "Superadmin") {
        return NextResponse.json(
          { error: "Only Superadmin can assign the Superadmin role." },
          { status: 403 }
        );
      }
      targetUser.role = role;
    }

    if (customPermissions !== undefined) {
      // Check permission update authorization
      if (auth.user.role !== "Superadmin" && !auth.permissions.includes("users.permissions")) {
        return NextResponse.json(
          { error: "Forbidden: Missing users.permissions" },
          { status: 403 }
        );
      }
      targetUser.customPermissions = customPermissions;
    }

    if (isActive !== undefined) {
      // Prevent deactivating own account
      if (String(targetUser._id) === String(auth.user._id)) {
        return NextResponse.json(
          { error: "You cannot deactivate your own account." },
          { status: 400 }
        );
      }
      targetUser.isActive = Boolean(isActive);
    }

    await targetUser.save();

    return NextResponse.json({
      success: true,
      message: "User updated successfully",
      user: {
        id: targetUser._id,
        name: targetUser.name,
        email: targetUser.email,
        role: targetUser.role,
        isActive: targetUser.isActive,
        customPermissions: targetUser.customPermissions,
      },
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
