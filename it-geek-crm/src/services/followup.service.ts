import { Followup, IFollowup } from "../models/Followup";
import { Enquiry } from "../models/Enquiry";
import { Activity } from "../models/Activity";
import { connectToDatabase } from "../lib/mongodb";
import mongoose from "mongoose";

export interface FollowupQueryParams {
  status?: string;
  assignedTo?: string;
  overdueOnly?: boolean;
  page?: number;
  limit?: number;
}

export async function listFollowups(params: FollowupQueryParams = {}) {
  await connectToDatabase();
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(50, Math.max(1, params.limit || 15));
  const skip = (page - 1) * limit;

  const query: Record<string, any> = {};

  if (params.status) {
    query.status = params.status;
  }
  if (params.assignedTo) {
    query.assignedTo = new mongoose.Types.ObjectId(params.assignedTo);
  }
  if (params.overdueOnly) {
    query.status = "pending";
    query.dueDate = { $lt: new Date() };
  }

  const [followups, total] = await Promise.all([
    Followup.find(query)
      .sort({ dueDate: 1 })
      .skip(skip)
      .limit(limit)
      .populate("enquiry", "enquiryId serviceCategory customerName status priority")
      .populate("customer", "name email phone")
      .populate("assignedTo", "name email")
      .populate("createdBy", "name email")
      .lean(),
    Followup.countDocuments(query),
  ]);

  return {
    followups,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function createFollowup(
  data: {
    enquiryId: string;
    customerId: string;
    assignedTo: string;
    dueDate: Date;
    notes?: string;
  },
  actor: { userId: mongoose.Types.ObjectId; name: string; email: string }
) {
  await connectToDatabase();

  const followup = await Followup.create({
    enquiry: new mongoose.Types.ObjectId(data.enquiryId),
    customer: new mongoose.Types.ObjectId(data.customerId),
    assignedTo: new mongoose.Types.ObjectId(data.assignedTo),
    dueDate: data.dueDate,
    notes: data.notes?.trim() || undefined,
    status: "pending",
    createdBy: actor.userId,
  });

  await Activity.create({
    enquiry: followup.enquiry,
    customer: followup.customer,
    actor: {
      userId: actor.userId,
      name: actor.name,
      email: actor.email,
      type: "user",
    },
    action: "followup.created",
    details: `${actor.name} scheduled a follow-up for ${data.dueDate.toLocaleString()}`,
    metadata: { followupId: followup._id, dueDate: data.dueDate },
    timestamp: new Date(),
  });

  return followup;
}

export async function completeFollowup(
  followupId: string,
  actor: { userId: mongoose.Types.ObjectId; name: string; email: string }
) {
  await connectToDatabase();
  const followup = await Followup.findById(followupId);
  if (!followup) return null;

  followup.status = "completed";
  followup.completedAt = new Date();
  followup.completedBy = actor.userId;
  await followup.save();

  await Activity.create({
    enquiry: followup.enquiry,
    customer: followup.customer,
    actor: {
      userId: actor.userId,
      name: actor.name,
      email: actor.email,
      type: "user",
    },
    action: "followup.completed",
    details: `${actor.name} marked follow-up as completed`,
    metadata: { followupId: followup._id },
    timestamp: new Date(),
  });

  return followup;
}
