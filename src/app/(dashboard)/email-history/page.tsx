"use client";

import React, { useState, useEffect } from "react";
import { Mail, Search, RefreshCw, Send, AlertTriangle, CheckCircle2, Clock, ChevronLeft, ChevronRight } from "lucide-react";

export default function EmailHistoryPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [queuedOutbox, setQueuedOutbox] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<string | null>(null);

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
            Resend transactional delivery logs, outbox queue state, and failure recovery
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
                    {item.failureReason && <span className="text-red-600">({item.failureReason})</span>}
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

      {/* Email Logs Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 border-b border-[#E2E8F0] text-gray-500 uppercase font-bold tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Recipient</th>
                <th className="py-3.5 px-4">Subject</th>
                <th className="py-3.5 px-4">Type</th>
                <th className="py-3.5 px-4">Related Enquiry</th>
                <th className="py-3.5 px-4">Sent Date</th>
                <th className="py-3.5 px-4">Delivery Status</th>
                <th className="py-3.5 px-4">Resend ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {logs.length > 0 ? (
                logs.map((log) => (
                  <tr key={log._id} className="hover:bg-blue-50/30 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-[11px] font-bold text-[#0A192F]">
                      {log.recipient}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-gray-800 max-w-xs truncate">
                      {log.subject}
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
                    <td className="py-3.5 px-4 text-gray-500">
                      {new Date(log.createdAt).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                          log.status === "delivered"
                            ? "bg-emerald-100 text-emerald-800"
                            : log.status === "sent"
                            ? "bg-blue-100 text-blue-800"
                            : log.status === "failed" || log.status === "bounced"
                            ? "bg-red-100 text-red-800"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[10px] text-gray-400 select-all">
                      {log.resendEmailId}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    {loading ? "Loading email logs..." : "No email delivery history found."}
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
    </div>
  );
}
