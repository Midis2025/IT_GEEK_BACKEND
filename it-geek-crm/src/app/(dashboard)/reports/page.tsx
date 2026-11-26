"use client";

import React, { useState, useEffect } from "react";
import { BarChart3, TrendingUp, Download, RefreshCw, PieChart as PieIcon, CheckCircle2 } from "lucide-react";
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

export default function ReportsPage() {
  const [data, setData] = useState<any>(null);
  const [range, setRange] = useState("all");
  const [loading, setLoading] = useState(true);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard/stats?range=${range}`);
      const json = await res.json();
      if (json.success) {
        setData(json.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [range]);

  const kpis = data?.kpis || { total: 0, resolved: 0, inProgress: 0, new: 0 };
  const resolutionRate = kpis.total > 0 ? Math.round((kpis.resolved / kpis.total) * 100) : 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0A192F] tracking-tight">
            Reports & Analytics
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Performance metrics, volume distribution, and service demand analysis
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-1 flex items-center gap-1 shadow-sm text-xs font-semibold">
            {[
              { id: "all", label: "All Time" },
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

          <a
            href="/api/enquiries?format=csv"
            className="flex items-center gap-1.5 bg-[#0066FF] hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-sm transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Data</span>
          </a>
        </div>
      </div>

      {/* Highlights Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
            Total Inbound Volume
          </div>
          <div className="text-3xl font-extrabold text-[#0A192F]">{kpis.total}</div>
          <div className="text-xs text-gray-400 mt-1">Customer enquiries received</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <div className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1">
            Resolution Rate
          </div>
          <div className="text-3xl font-extrabold text-emerald-600">{resolutionRate}%</div>
          <div className="text-xs text-gray-400 mt-1">
            {kpis.resolved} of {kpis.total} enquiries resolved
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <div className="text-xs font-bold text-[#0066FF] uppercase tracking-wider mb-1">
            Active Workload
          </div>
          <div className="text-3xl font-extrabold text-[#0066FF]">
            {kpis.new + kpis.inProgress}
          </div>
          <div className="text-xs text-gray-400 mt-1">Open cases being processed</div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <h3 className="font-bold text-base text-[#0A192F] mb-1">Monthly Enquiry Trend</h3>
          <p className="text-xs text-gray-400 mb-6">Historical demand curve over past months</p>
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
                No monthly data recorded yet.
              </div>
            )}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <h3 className="font-bold text-base text-[#0A192F] mb-1">Service Demand Distribution</h3>
          <p className="text-xs text-gray-400 mb-6">Proportion of requests by category</p>
          <div className="h-64 w-full">
            {data?.serviceDistribution && data.serviceDistribution.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.serviceDistribution}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    innerRadius={50}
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
                No category data available.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
