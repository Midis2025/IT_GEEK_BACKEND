"use client";

import React, { useState, useEffect } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  AlertCircle,
  Filter,
  RefreshCw,
  User,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
} from "lucide-react";

export default function FollowupsPage() {
  const [followups, setFollowups] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [statusFilter, setStatusFilter] = useState("all");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchFollowups = async (page = 1) => {
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: String(page),
        limit: String(pagination.limit),
        status: statusFilter === "all" ? "" : statusFilter,
        overdue: String(overdueOnly),
      });

      const res = await fetch(`/api/followups?${query.toString()}`);
      const data = await res.json();
      if (data.success) {
        setFollowups(data.followups);
        setPagination(data.pagination);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFollowups(1);
  }, [statusFilter, overdueOnly]);

  const handleMarkComplete = async (id: string) => {
    try {
      const res = await fetch(`/api/followups/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "complete" }),
      });
      if (res.ok) {
        fetchFollowups(pagination.page);
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0A192F] tracking-tight">
            Follow-up Reminders
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Track pending callbacks, customer check-ins, and scheduled technician actions
          </p>
        </div>

        <button
          onClick={() => fetchFollowups(pagination.page)}
          className="p-2.5 bg-white hover:bg-gray-50 text-[#0A192F] rounded-xl border border-[#E2E8F0] shadow-sm transition-all"
          title="Refresh"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-sm flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 bg-gray-50 p-1 rounded-xl border border-gray-200 text-xs font-semibold">
          {["all", "pending", "completed", "rescheduled", "cancelled"].map((st) => (
            <button
              key={st}
              onClick={() => {
                setStatusFilter(st);
                setOverdueOnly(false);
              }}
              className={`px-3 py-1.5 rounded-lg capitalize transition-all ${
                statusFilter === st && !overdueOnly
                  ? "bg-[#0066FF] text-white shadow-sm"
                  : "text-gray-600 hover:text-[#0A192F]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <button
          onClick={() => {
            setOverdueOnly(!overdueOnly);
            if (!overdueOnly) setStatusFilter("pending");
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
            overdueOnly
              ? "bg-red-600 text-white border-red-600"
              : "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
          }`}
        >
          <AlertCircle className="w-3.5 h-3.5" />
          <span>Show Overdue Only</span>
        </button>
      </div>

      {/* Follow-ups List Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 border-b border-[#E2E8F0] text-gray-500 uppercase font-bold tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Due Date & Time</th>
                <th className="py-3.5 px-4">Related Enquiry</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Assigned Specialist</th>
                <th className="py-3.5 px-4">Notes</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {followups.length > 0 ? (
                followups.map((f) => {
                  const isOverdue = f.status === "pending" && new Date(f.dueDate) < new Date();
                  return (
                    <tr key={f._id} className="hover:bg-blue-50/30 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`font-bold ${isOverdue ? "text-red-600" : "text-[#0A192F]"}`}>
                          {new Date(f.dueDate).toLocaleString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        {isOverdue && (
                          <span className="block text-[10px] text-red-500 font-extrabold uppercase">
                            Overdue
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {f.enquiry ? (
                          <a
                            href={`/enquiries/${f.enquiry._id}`}
                            className="font-bold text-[#0066FF] hover:underline"
                          >
                            {f.enquiry.enquiryId}
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-gray-800">
                        {f.customer?.name || "Customer"}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#0A192F]">
                        {f.assignedTo?.name || "Unassigned"}
                      </td>
                      <td className="py-3.5 px-4 text-gray-600 max-w-xs truncate">
                        {f.notes || <span className="text-gray-300 italic">No notes</span>}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            f.status === "completed"
                              ? "bg-emerald-100 text-emerald-800"
                              : isOverdue
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {f.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {f.status === "pending" ? (
                          <button
                            onClick={() => handleMarkComplete(f._id)}
                            className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold px-2.5 py-1 rounded-lg transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Complete</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-gray-400">Completed</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    {loading ? "Loading follow-ups..." : "No follow-up items found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="py-3 px-4 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-gray-500">
          <div>
            Showing <strong>{followups.length}</strong> of <strong>{pagination.total}</strong> follow-ups
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => fetchFollowups(pagination.page - 1)}
              className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-semibold">
              Page {pagination.page} of {pagination.totalPages || 1}
            </span>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => fetchFollowups(pagination.page + 1)}
              className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
