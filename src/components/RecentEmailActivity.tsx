"use client";

import React, { useState, useEffect } from "react";
import {
  Mail,
  RefreshCw,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  AlertOctagon,
  Eye,
  MousePointer,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import { EmailDetailModal, EmailLogItem } from "./EmailDetailModal";

interface RecentEmailActivityProps {
  limit?: number;
  className?: string;
}

export function RecentEmailActivity({ limit = 15, className = "" }: RecentEmailActivityProps) {
  const [logs, setLogs] = useState<EmailLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEmail, setSelectedEmail] = useState<EmailLogItem | null>(null);

  const fetchRecentLogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/email-logs?page=1&limit=${limit}&search=&status=all`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to load recent email logs");
      }
      setLogs(data.logs || []);
    } catch (err: any) {
      console.error("[RecentEmailActivity] Fetch error:", err);
      setError(err.message || "Failed to load email activity. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecentLogs();
  }, [limit]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "delivered":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "sent":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "delivery_delayed":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "bounced":
      case "complained":
      case "failed":
        return "bg-red-50 text-red-700 border-red-200";
      case "queued":
      case "processing":
      default:
        return "bg-gray-100 text-gray-700 border-gray-200";
    }
  };

  return (
    <>
      <div className={`bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm ${className}`}>
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0066FF] flex items-center justify-center font-bold">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0A192F]">Recent Email Activity</h3>
              <p className="text-xs text-gray-400">
                Outgoing transactional emails and live Resend delivery events
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchRecentLogs}
              disabled={loading}
              title="Refresh email activity"
              className="p-2 bg-gray-50 hover:bg-gray-100 border border-[#E2E8F0] text-gray-600 rounded-xl transition-all shadow-2xs disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>

            <a
              href="/email-history"
              className="text-xs font-semibold text-[#0066FF] hover:underline flex items-center gap-1 bg-blue-50/70 hover:bg-blue-100/70 px-3 py-1.5 rounded-xl border border-blue-200/50 transition-colors"
            >
              <span>View All</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between text-xs text-red-700 mb-4 animate-in fade-in duration-150">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={fetchRecentLogs}
              className="font-bold underline hover:text-red-900 ml-4 flex-shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Content Area */}
        {loading ? (
          /* Loading Skeleton */
          <div className="space-y-3 py-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-12 bg-gray-100/80 rounded-xl animate-pulse flex items-center px-4 justify-between"
              >
                <div className="w-1/4 h-3 bg-gray-200 rounded"></div>
                <div className="w-1/3 h-3 bg-gray-200 rounded"></div>
                <div className="w-16 h-4 bg-gray-200 rounded-full"></div>
                <div className="w-20 h-3 bg-gray-200 rounded"></div>
              </div>
            ))}
          </div>
        ) : logs.length === 0 ? (
          /* Empty State */
          <div className="py-12 text-center text-gray-400">
            <Mail className="w-10 h-10 mx-auto text-gray-300 mb-2" />
            <p className="text-sm font-semibold text-gray-600">No recent email activity</p>
            <p className="text-xs text-gray-400 mt-0.5">
              Emails dispatched to customers or administrators will appear here.
            </p>
          </div>
        ) : (
          /* Email Activity Table */
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead className="border-b border-[#E2E8F0] text-gray-400 uppercase font-semibold text-[11px]">
                <tr>
                  <th className="pb-3 px-3">Recipient</th>
                  <th className="pb-3 px-3">Subject</th>
                  <th className="pb-3 px-3">Category</th>
                  <th className="pb-3 px-3">Status</th>
                  <th className="pb-3 px-3">Sent Time</th>
                  <th className="pb-3 px-3">Delivered</th>
                  <th className="pb-3 px-3">Enquiry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {logs.map((log) => (
                  <tr
                    key={log._id}
                    onClick={() => setSelectedEmail(log)}
                    className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                    title="Click to view delivery details"
                  >
                    {/* Recipient */}
                    <td className="py-3 px-3">
                      <div className="font-mono text-[11px] font-bold text-[#0A192F] group-hover:text-[#0066FF] transition-colors truncate max-w-[170px]">
                        {log.recipient}
                      </div>
                      {log.customerRef?.name && (
                        <div className="text-[10px] text-gray-400 truncate max-w-[170px]">
                          {log.customerRef.name}
                        </div>
                      )}
                    </td>

                    {/* Subject */}
                    <td className="py-3 px-3 max-w-[220px]">
                      <div className="font-medium text-gray-800 truncate" title={log.subject}>
                        {log.subject}
                      </div>
                      {log.errorMessage && (
                        <div className="text-[10px] text-red-600 font-semibold truncate mt-0.5 flex items-center gap-1">
                          <AlertOctagon className="w-2.5 h-2.5" />
                          <span>{log.errorMessage}</span>
                        </div>
                      )}
                    </td>

                    {/* Type/Category */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 text-[10px] font-semibold">
                        {log.type}
                      </span>
                    </td>

                    {/* Status Badge */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase border ${getStatusBadge(
                          log.status
                        )}`}
                      >
                        {log.status.replace("_", " ")}
                      </span>
                    </td>

                    {/* Sent Time */}
                    <td className="py-3 px-3 text-gray-500 whitespace-nowrap">
                      {new Date(log.sentAt || log.createdAt).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>

                    {/* Delivery Timestamp */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      {log.deliveredAt ? (
                        <span className="text-emerald-700 font-semibold flex items-center gap-1 text-[11px]">
                          <CheckCircle2 className="w-3 h-3" />
                          {new Date(log.deliveredAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      ) : log.deliveryDelayedAt ? (
                        <span className="text-amber-700 font-medium flex items-center gap-1 text-[11px]">
                          <Clock className="w-3 h-3" />
                          Delayed
                        </span>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>

                    {/* Associated Enquiry */}
                    <td className="py-3 px-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      {log.enquiryRef ? (
                        <a
                          href={`/enquiries/${log.enquiryRef._id}`}
                          className="font-bold text-[#0066FF] hover:underline flex items-center gap-1"
                        >
                          <span>{log.enquiryRef.enquiryId}</span>
                          <ExternalLink className="w-3 h-3 opacity-60" />
                        </a>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal View */}
      <EmailDetailModal email={selectedEmail} onClose={() => setSelectedEmail(null)} />
    </>
  );
}

export default RecentEmailActivity;
