import mongoose from "mongoose";
import { Enquiry } from "../models/Enquiry";
import { Followup } from "../models/Followup";
import { Activity } from "../models/Activity";
import { User } from "../models/User";
import { connectToDatabase } from "../lib/mongodb";

export interface DashboardFilter {
  startDate?: Date;
  endDate?: Date;
}

export async function getDashboardData(filter: DashboardFilter = {}) {
  await connectToDatabase();

  const dateMatch: Record<string, any> = {};
  if (filter.startDate || filter.endDate) {
    dateMatch.createdAt = {};
    if (filter.startDate) dateMatch.createdAt.$gte = filter.startDate;
    if (filter.endDate) dateMatch.createdAt.$lte = filter.endDate;
  }

  // 1. KPI Counts via Aggregation
  const statusCountsPromise = Enquiry.aggregate([
    ...(Object.keys(dateMatch).length ? [{ $match: dateMatch }] : []),
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
      },
    },
  ]);

  const totalEnquiriesPromise = Enquiry.countDocuments(dateMatch);

  // Overdue follow-ups count
  const overdueFollowupsPromise = Followup.countDocuments({
    status: "pending",
    dueDate: { $lt: new Date() },
  });

  // 2. Monthly Trend (Past 6 Months)
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  sixMonthsAgo.setDate(1);
  sixMonthsAgo.setHours(0, 0, 0, 0);

  const monthlyTrendPromise = Enquiry.aggregate([
    { $match: { createdAt: { $gte: sixMonthsAgo } } },
    {
      $group: {
        _id: {
          year: { $year: "$createdAt" },
          month: { $month: "$createdAt" },
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { "_id.year": 1, "_id.month": 1 } },
  ]);

  // 3. Service Category Distribution
  const serviceDistributionPromise = Enquiry.aggregate([
    ...(Object.keys(dateMatch).length ? [{ $match: dateMatch }] : []),
    {
      $group: {
        _id: "$serviceCategory",
        count: { $sum: 1 },
      },
    },
    { $sort: { count: -1 } },
  ]);

  // 4. Employee Workload (Assigned Enquiries)
  const employeeWorkloadPromise = Enquiry.aggregate([
    { $match: { assignedTo: { $ne: null }, status: { $nin: ["Resolved", "Closed", "Spam"] } } },
    {
      $group: {
        _id: "$assignedTo",
        count: { $sum: 1 },
      },
    },
    {
      $lookup: {
        from: "users",
        localField: "_id",
        foreignField: "_id",
        as: "user",
      },
    },
    { $unwind: "$user" },
    {
      $project: {
        _id: 1,
        count: 1,
        name: "$user.name",
        email: "$user.email",
      },
    },
    { $sort: { count: -1 } },
  ]);

  // 5. Recent Enquiries (Latest 8)
  const recentEnquiriesPromise = Enquiry.find(dateMatch)
    .sort({ createdAt: -1 })
    .limit(8)
    .populate("assignedTo", "name email")
    .lean();

  // 6. Recent Activities (Latest 10)
  const recentActivitiesPromise = Activity.find()
    .sort({ timestamp: -1 })
    .limit(10)
    .lean();

  // 7. Upcoming Followups (Next 5)
  const upcomingFollowupsPromise = Followup.find({
    status: "pending",
  })
    .sort({ dueDate: 1 })
    .limit(5)
    .populate("enquiry", "enquiryId serviceCategory customerName")
    .populate("assignedTo", "name email")
    .lean();

  const [
    statusCounts,
    totalEnquiries,
    overdueFollowups,
    monthlyTrendRaw,
    serviceDistribution,
    employeeWorkload,
    recentEnquiries,
    recentActivities,
    upcomingFollowups,
  ] = await Promise.all([
    statusCountsPromise,
    totalEnquiriesPromise,
    overdueFollowupsPromise,
    monthlyTrendPromise,
    serviceDistributionPromise,
    employeeWorkloadPromise,
    recentEnquiriesPromise,
    recentActivitiesPromise,
    upcomingFollowupsPromise,
  ]);

  const kpis: Record<string, number> = {
    total: totalEnquiries,
    new: 0,
    contacted: 0,
    inProgress: 0,
    waitingForCustomer: 0,
    resolved: 0,
    closed: 0,
    spam: 0,
    overdueFollowups,
  };

  statusCounts.forEach((item) => {
    const key = item._id;
    if (key === "New") kpis.new = item.count;
    if (key === "Contacted") kpis.contacted = item.count;
    if (key === "In Progress") kpis.inProgress = item.count;
    if (key === "Waiting for Customer") kpis.waitingForCustomer = item.count;
    if (key === "Resolved") kpis.resolved = item.count;
    if (key === "Closed") kpis.closed = item.count;
    if (key === "Spam") kpis.spam = item.count;
  });

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthlyTrend = monthlyTrendRaw.map((m) => ({
    name: `${monthNames[m._id.month - 1]} ${m._id.year}`,
    enquiries: m.count,
  }));

  return {
    kpis,
    monthlyTrend,
    serviceDistribution: serviceDistribution.map((s) => ({
      name: s._id,
      count: s.count,
    })),
    employeeWorkload,
    recentEnquiries,
    recentActivities,
    upcomingFollowups,
  };
}
