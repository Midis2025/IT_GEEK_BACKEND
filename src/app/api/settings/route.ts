import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Setting } from "@/models/Setting";

export async function GET() {
  try {
    await requireAuth("enquiries.view");
    await connectToDatabase();

    let settings: any = await Setting.findById("app_settings").lean();
    if (!settings) {
      settings = await Setting.create({ _id: "app_settings" });
    }

    return NextResponse.json({ success: true, settings });
  } catch (err: any) {
    const status = err.message?.startsWith("FORBIDDEN")
      ? 403
      : err.message?.startsWith("UNAUTHORIZED") || err.message?.startsWith("MFA_REQUIRED")
      ? 401
      : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAuth("settings.manage");
    await connectToDatabase();

    const body = await req.json();
    let settings = await Setting.findById("app_settings");
    if (!settings) {
      settings = new Setting({ _id: "app_settings" });
    }

    if (body.businessInfo) {
      settings.businessInfo = { ...settings.businessInfo, ...body.businessInfo };
    }
    if (body.emailSettings) {
      settings.emailSettings = { ...settings.emailSettings, ...body.emailSettings };
    }
    if (body.security) {
      settings.security = { ...settings.security, ...body.security };
    }
    settings.updatedBy = auth.user._id;

    await settings.save();

    return NextResponse.json({
      success: true,
      message: "Settings updated successfully",
      settings,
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
