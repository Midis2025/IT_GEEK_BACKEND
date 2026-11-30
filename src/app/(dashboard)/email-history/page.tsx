"use client";

import React, { useState, useEffect } from "react";
import { EmailDetailModal, EmailLogItem } from "@/components/EmailDetailModal";
import {
  Mail,
  Search,
  RefreshCw,
  Send,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ChevronLeft,
  ChevronRight,
  Eye,
  MousePointer,
  AlertOctagon,
} from "lucide-react";

export default function EmailHistoryPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [queuedOutbox, setQueuedOutbox] = useState<any[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({
    sent: 0,
    delivered: 0,
    bounced: 0,
    complained: 0,
    failed: 0,
    delivery_delayed: 0,
  });
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [selectedEmail, setSelectedEmail] = useState<EmailLogItem | null>(null);

  const fetchLogs = async (page = 1) => {
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: String(page),
        limit: String(pagination.limit),
        search: search.trim(),
        status: statusFilter,
      });

      const res = await fetch(`/api/email-logs?${query.toString()}`);
      const data = await res.json();
      if (data.success) {
        setLogs(data.logs);
        setQueuedOutbox(data.queuedOutbox || []);
        if (data.stats) setStats(data.stats);
        setPagination(data.pagination);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(1);
  }, [statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLogs(1);
  };

  const handleRetry = async (outboxId: string) => {
    setRetryingId(outboxId);
    try {
      const res = await fetch("/api/email-logs/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outboxId }),
      });
      if (res.ok) {
        fetchLogs(pagination.page);
      }
    } finally {
      setRetryingId(null);
    }
  };

  const handleRunWorker = async () => {
    try {
      await fetch("/api/email-logs/worker", { method: "POST" });
      fetchLogs(pagination.page);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0A192F] tracking-tight">
            Email Delivery History
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Resend transactional delivery logs, webhook events, and failure recovery
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleRunWorker}
            className="flex items-center gap-1.5 bg-[#0066FF] hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-sm transition-all"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Process Outbox Queue</span>
          </button>
          <button
            onClick={() => fetchLogs(pagination.page)}
            className="p-2.5 bg-white hover:bg-gray-50 text-[#0A192F] rounded-xl border border-[#E2E8F0] shadow-sm transition-all"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Metrics Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-2xl border border-[#E2E8F0] shadow-2xs">
          <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Total Sent</div>
          <div className="text-xl font-extrabold text-[#0A192F] mt-1">{stats.sent || 0}</div>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-[#E2E8F0] shadow-2xs">
          <div className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Delivered</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1">{stats.delivered || 0}</div>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-[#E2E8F0] shadow-2xs">
          <div className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">Delayed</div>
          <div className="text-xl font-extrabold text-amber-700 mt-1">{stats.delivery_delayed || 0}</div>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-[#E2E8F0] shadow-2xs">
          <div className="text-[11px] font-bold text-red-600 uppercase tracking-wider">Bounced</div>
          <div className="text-xl font-extrabold text-red-700 mt-1">{stats.bounced || 0}</div>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-[#E2E8F0] shadow-2xs">
          <div className="text-[11px] font-bold text-rose-600 uppercase tracking-wider">Complained</div>
          <div className="text-xl font-extrabold text-rose-700 mt-1">{stats.complained || 0}</div>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-[#E2E8F0] shadow-2xs">
          <div className="text-[11px] font-bold text-gray-600 uppercase tracking-wider">Failed</div>
          <div className="text-xl font-extrabold text-gray-700 mt-1">{stats.failed || 0}</div>
        </div>
      </div>

      {/* Outbox Pending / Retry Queue (If Any) */}
      {queuedOutbox.length > 0 && (
        <div className="bg-amber-50/70 p-5 rounded-2xl border border-amber-200">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-amber-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              <span>Pending & Failed Outbox Records ({queuedOutbox.length})</span>
            </h3>
          </div>

          <div className="space-y-2">
            {queuedOutbox.map((item) => (
              <div
                key={item._id}
                className="bg-white p-3 rounded-xl border border-amber-200 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-bold text-gray-900">{item.recipient}</span> &bull;{" "}
                  <span className="text-gray-600">{item.subject}</span>
                  <div className="text-[10px] text-gray-400 mt-0.5">
                    Type: {item.type} | Attempts: {item.attempts}/{item.maxAttempts}{" "}
                    {item.failureReason && <span className="text-red-600 font-semibold">({item.failureReason})</span>}
                  </div>
                </div>

                <button
                  onClick={() => handleRetry(item._id)}
                  disabled={retryingId === item._id}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-semibold px-3 py-1.5 rounded-lg text-xs"
                >
                  {retryingId === item._id ? "Retrying..." : "Retry Now"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-[#E2E8F0]">
        <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
          <input
            type="text"
            placeholder="Search recipient, subject, ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-gray-50 border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
          />
        </form>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
          {["all", "sent", "delivered", "delivery_delayed", "bounced", "complained", "failed"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-all ${
                statusFilter === st
                  ? "bg-[#0066FF] text-white shadow-2xs"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {st.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>

      {/* Email Logs Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 border-b border-[#E2E8F0] text-gray-500 uppercase font-bold tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Recipient</th>
                <th className="py-3.5 px-4">Subject</th>
                <th className="py-3.5 px-4">Type</th>
                <th className="py-3.5 px-4">Related Enquiry / Customer</th>
                <th className="py-3.5 px-4">Delivery Status</th>
                <th className="py-3.5 px-4">Engagement</th>
                <th className="py-3.5 px-4">Sent Date</th>
                <th className="py-3.5 px-4">Resend ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {logs.length > 0 ? (
                logs.map((log) => (
                  <tr
                    key={log._id}
                    onClick={() => setSelectedEmail(log)}
                    className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                    title="Click to view full delivery details"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-mono text-[11px] font-bold text-[#0A192F]">
                        {log.recipient}
                      </div>
                      {log.customerRef && (
                        <div className="text-[10px] text-gray-500">{log.customerRef.name}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-medium text-gray-800 truncate" title={log.subject}>
                        {log.subject}
                      </div>
                      {log.errorMessage && (
                        <div className="text-[10px] text-red-600 font-medium truncate mt-0.5">
                          {log.errorMessage}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 text-[10px] font-semibold">
                        {log.type}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {log.enquiryRef ? (
                        <a
                          href={`/enquiries/${log.enquiryRef._id}`}
                          className="font-bold text-[#0066FF] hover:underline"
                        >
                          {log.enquiryRef.enquiryId}
                        </a>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                          log.status === "delivered"
                            ? "bg-emerald-100 text-emerald-800"
                            : log.status === "sent"
                            ? "bg-blue-100 text-blue-800"
                            : log.status === "bounced" || log.status === "complained" || log.status === "failed"
                            ? "bg-red-100 text-red-800"
                            : log.status === "delivery_delayed"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {log.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        {log.openedAt ? (
                          <span className="flex items-center gap-1 text-[10px] text-blue-600 font-semibold" title={`Opened: ${new Date(log.openedAt).toLocaleTimeString()}`}>
                            <Eye className="w-3.5 h-3.5" /> Opened
                          </span>
                        ) : null}
                        {log.clickedAt ? (
                          <span className="flex items-center gap-1 text-[10px] text-emerald-600 font-semibold" title={`Clicked: ${new Date(log.clickedAt).toLocaleTimeString()}`}>
                            <MousePointer className="w-3 h-3" /> Clicked
                          </span>
                        ) : null}
                        {!log.openedAt && !log.clickedAt && (
                          <span className="text-gray-300 text-[10px]">—</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-gray-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[10px] text-gray-400 select-all">
                      {log.resendEmailId}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-400">
                    {loading ? "Loading email delivery logs..." : "No email delivery history found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="py-3 px-4 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-gray-500">
          <div>
            Showing <strong>{logs.length}</strong> of <strong>{pagination.total}</strong> delivery logs
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => fetchLogs(pagination.page - 1)}
              className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-semibold">
              Page {pagination.page} of {pagination.totalPages || 1}
            </span>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => fetchLogs(pagination.page + 1)}
              className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Email Detail View Modal */}
      <EmailDetailModal email={selectedEmail} onClose={() => setSelectedEmail(null)} />
    </div>
  );
}
