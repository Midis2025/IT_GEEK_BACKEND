"use client";

import React, { useState, useEffect } from "react";
import { RecentEmailActivity } from "@/components/RecentEmailActivity";
import {
  Inbox,
  AlertCircle,
  Clock,
  CheckCircle2,
  Users,
  Activity as ActivityIcon,
  Calendar,
  ArrowUpRight,
  TrendingUp,
  RefreshCw,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const PIE_COLORS = ["#0066FF", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#06B6D4", "#64748B"];

export default function DashboardOverviewPage() {
  const [range, setRange] = useState("all");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard/stats?range=${range}`);
      const json = await res.json();
      if (json.success) {
        setData(json.data);
      }
    } catch (e) {
      console.error("Failed to load dashboard stats", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [range]);

  const kpis = data?.kpis || {
    total: 0,
    new: 0,
    contacted: 0,
    inProgress: 0,
    waitingForCustomer: 0,
    resolved: 0,
    closed: 0,
    overdueFollowups: 0,
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header & Date Range Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0A192F] tracking-tight">
            Dashboard Overview
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Real-time customer enquiries and operational metrics
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-1 flex items-center gap-1 shadow-sm text-xs font-semibold">
            {[
              { id: "all", label: "All Time" },
              { id: "today", label: "Today" },
              { id: "7d", label: "Last 7 Days" },
              { id: "30d", label: "30 Days" },
              { id: "3m", label: "3 Months" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setRange(tab.id)}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  range === tab.id
                    ? "bg-[#0066FF] text-white shadow-sm"
                    : "text-gray-600 hover:text-[#0A192F]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            onClick={fetchStats}
            title="Refresh statistics"
            className="p-2 bg-white border border-[#E2E8F0] hover:bg-gray-50 rounded-xl text-gray-600 transition-colors shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Total Enquiries</span>
            <Inbox className="w-4 h-4 text-[#0066FF]" />
          </div>
          <div className="text-3xl font-extrabold text-[#0A192F]">{kpis.total}</div>
          <div className="text-xs text-gray-400 mt-1">Active customer submissions</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <div className="flex items-center justify-between text-blue-600 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">New Enquiries</span>
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse"></span>
          </div>
          <div className="text-3xl font-extrabold text-[#0066FF]">{kpis.new}</div>
          <div className="text-xs text-gray-400 mt-1">Awaiting specialist contact</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <div className="flex items-center justify-between text-amber-600 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">In Progress</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-3xl font-extrabold text-amber-600">{kpis.inProgress}</div>
          <div className="text-xs text-gray-400 mt-1">Active technician sessions</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <div className="flex items-center justify-between text-emerald-600 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Resolved</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-3xl font-extrabold text-emerald-600">{kpis.resolved}</div>
          <div className="text-xs text-gray-400 mt-1">Successfully solved cases</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <div className="flex items-center justify-between text-indigo-600 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Contacted</span>
            <Users className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-3xl font-extrabold text-indigo-600">{kpis.contacted}</div>
          <div className="text-xs text-gray-400 mt-1">Initial contact made</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <div className="flex items-center justify-between text-orange-600 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Waiting for Customer</span>
            <Clock className="w-4 h-4 text-orange-500" />
          </div>
          <div className="text-3xl font-extrabold text-orange-600">{kpis.waitingForCustomer}</div>
          <div className="text-xs text-gray-400 mt-1">Customer response pending</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <div className="flex items-center justify-between text-slate-600 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Closed</span>
            <CheckCircle2 className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-700">{kpis.closed}</div>
          <div className="text-xs text-gray-400 mt-1">Completed & archived</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <div className="flex items-center justify-between text-red-600 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Overdue Follow-ups</span>
            <AlertCircle className="w-4 h-4 text-red-500" />
          </div>
          <div className="text-3xl font-extrabold text-red-600">{kpis.overdueFollowups}</div>
          <div className="text-xs text-gray-400 mt-1">Requires urgent action</div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Trend Chart */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-bold text-[#0A192F]">Enquiries Over Time</h3>
              <p className="text-xs text-gray-400">Monthly inbound volume</p>
            </div>
            <TrendingUp className="w-4 h-4 text-[#0066FF]" />
          </div>
          <div className="h-64 w-full">
            {data?.monthlyTrend && data.monthlyTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlyTrend}>
                  <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} tickLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0A192F",
                      borderRadius: "10px",
                      color: "#fff",
                      border: "none",
                    }}
                  />
                  <Bar dataKey="enquiries" fill="#0066FF" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-gray-400">
                No monthly data available yet.
              </div>
            )}
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#0A192F]">Services Breakdown</h3>
              <p className="text-xs text-gray-400">Volume by requested service</p>
            </div>
          </div>
          <div className="h-48 w-full">
            {data?.serviceDistribution && data.serviceDistribution.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.serviceDistribution}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={65}
                    innerRadius={40}
                  >
                    {data.serviceDistribution.map((entry: any, index: number) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={PIE_COLORS[index % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-gray-400">
                No service data available.
              </div>
            )}
          </div>

          <div className="mt-4 space-y-2 max-h-32 overflow-y-auto pr-1">
            {data?.serviceDistribution?.map((item: any, idx: number) => (
              <div key={idx} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 truncate mr-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  ></span>
                  <span className="truncate text-gray-700">{item.name}</span>
                </div>
                <span className="font-bold text-[#0A192F]">{item.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Enquiries & Followups / Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Enquiries Table */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#0A192F]">Recent Enquiries</h3>
              <p className="text-xs text-gray-400">Latest customer submissions</p>
            </div>
            <a
              href="/enquiries"
              className="text-xs text-[#0066FF] hover:underline font-semibold flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-gray-100 text-gray-400 uppercase font-semibold">
                <tr>
                  <th className="pb-3">Enquiry ID</th>
                  <th className="pb-3">Customer</th>
                  <th className="pb-3">Service</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data?.recentEnquiries?.length > 0 ? (
                  data.recentEnquiries.map((enq: any) => (
                    <tr key={enq._id} className="hover:bg-gray-50 transition-colors">
                      <td className="py-3 font-semibold text-[#0066FF]">
                        <a href={`/enquiries/${enq._id}`} className="hover:underline">
                          {enq.enquiryId}
                        </a>
                      </td>
                      <td className="py-3 font-medium text-gray-800">{enq.customerName}</td>
                      <td className="py-3 text-gray-600 truncate max-w-[150px]">{enq.serviceCategory}</td>
                      <td className="py-3">
                        <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          enq.status === "New" ? "bg-blue-50 text-blue-700" :
                          enq.status === "In Progress" ? "bg-amber-50 text-amber-700" :
                          enq.status === "Resolved" ? "bg-emerald-50 text-emerald-700" :
                          "bg-gray-100 text-gray-700"
                        }`}>
                          {enq.status}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className={`font-semibold ${
                          enq.priority === "Urgent" ? "text-red-600" :
                          enq.priority === "High" ? "text-orange-600" :
                          "text-gray-600"
                        }`}>
                          {enq.priority}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-gray-400">
                      No enquiries recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Activity Feed */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#0A192F]">Live Activity Feed</h3>
              <p className="text-xs text-gray-400">Audit trail of recent events</p>
            </div>
            <ActivityIcon className="w-4 h-4 text-emerald-500" />
          </div>

          <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
            {data?.recentActivities?.length > 0 ? (
              data.recentActivities.map((act: any) => (
                <div key={act._id} className="flex items-start gap-3 text-xs">
                  <div className="w-6 h-6 rounded-full bg-blue-50 text-[#0066FF] flex items-center justify-center font-bold flex-shrink-0 mt-0.5">
                    &bull;
                  </div>
                  <div>
                    <div className="font-semibold text-gray-800">{act.details}</div>
                    <div className="text-[10px] text-gray-400 mt-0.5">
                      {new Date(act.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} &bull; {act.actor?.name || "System"}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-gray-400 text-xs">
                No recent activity logged.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Email Activity Section */}
      <RecentEmailActivity limit={15} />
    </div>
  );
}
