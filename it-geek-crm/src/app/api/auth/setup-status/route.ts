import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";
import { Setting } from "@/models/Setting";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectToDatabase();

    // 1. Check permanent setup completion indicator in settings
    const setting = await Setting.findById("app_settings").lean();
    if (setting?.security?.initialSetupCompleted) {
      return NextResponse.json({
        setupRequired: false,
        superadminExists: true,
        setupCompleted: true,
      });
    }

    // 2. Check if any Superadmin user exists in database
    const existingSuperadmin = await User.findOne({ role: "Superadmin" }).lean();
    if (existingSuperadmin) {
      // Backfill setting flag if superadmin already exists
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

      return NextResponse.json({
        setupRequired: false,
        superadminExists: true,
        setupCompleted: true,
      });
    }

    // No superadmin exists and setup has never been completed
    return NextResponse.json({
      setupRequired: true,
      superadminExists: false,
      setupCompleted: false,
    });
  } catch (err: any) {
    console.error("[Setup Status Error]:", err);
    return NextResponse.json(
      { error: "Failed to determine initial setup status" },
      { status: 500 }
    );
  }
}
