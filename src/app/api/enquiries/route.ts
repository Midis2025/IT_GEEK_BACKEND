import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Enquiry } from "@/models/Enquiry";
import mongoose from "mongoose";

export async function GET(req: NextRequest) {
  try {
    await requireAuth("enquiries.view");
    await connectToDatabase();

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "10")));
    const skip = (page - 1) * limit;

    const search = searchParams.get("search")?.trim();
    const service = searchParams.get("service")?.trim();
    const status = searchParams.get("status")?.trim();
    const priority = searchParams.get("priority")?.trim();
    const assignedTo = searchParams.get("assignedTo")?.trim();
    const format = searchParams.get("format"); // "csv" for export

    const query: Record<string, any> = {};

    if (search) {
      const searchRegex = new RegExp(search, "i");
      query.$or = [
        { enquiryId: searchRegex },
        { customerName: searchRegex },
        { email: searchRegex },
        { phone: searchRegex },
        { issueDescription: searchRegex },
      ];
    }

    if (service && service !== "all") {
      query.serviceCategory = service;
    }
    if (status && status !== "all") {
      query.status = status;
    }
    if (priority && priority !== "all") {
      query.priority = priority;
    }
    if (assignedTo && assignedTo !== "all") {
      query.assignedTo = assignedTo === "unassigned" ? null : new mongoose.Types.ObjectId(assignedTo);
    }

    // CSV Export
    if (format === "csv") {
      const allEnquiries = await Enquiry.find(query)
        .sort({ createdAt: -1 })
        .populate("assignedTo", "name")
        .lean();

      const headers = [
        "Enquiry ID",
        "Customer Name",
        "Email",
        "Phone",
        "Service Category",
        "Status",
        "Priority",
        "Assigned To",
        "Created At",
      ];

      const csvRows = [headers.join(",")];
      allEnquiries.forEach((e: any) => {
        csvRows.push(
          [
            `"${e.enquiryId}"`,
            `"${(e.customerName || "").replace(/"/g, '""')}"`,
            `"${e.email}"`,
            `"${e.phone || ""}"`,
            `"${e.serviceCategory}"`,
            `"${e.status}"`,
            `"${e.priority}"`,
            `"${e.assignedTo?.name || "Unassigned"}"`,
            `"${new Date(e.createdAt).toISOString()}"`,
          ].join(",")
        );
      });

      return new NextResponse(csvRows.join("\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="itgeek-enquiries-${Date.now()}.csv"`,
        },
      });
    }

    const [enquiries, total] = await Promise.all([
      Enquiry.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("assignedTo", "name email")
        .lean(),
      Enquiry.countDocuments(query),
    ]);

    return NextResponse.json({
      success: true,
      enquiries,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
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
