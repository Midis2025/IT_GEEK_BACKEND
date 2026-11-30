"use client";

import React from "react";
import {
  X,
  Mail,
  CheckCircle2,
  AlertCircle,
  Clock,
  Eye,
  MousePointer,
  AlertOctagon,
  Calendar,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";

export interface EmailLogItem {
  _id: string;
  resendEmailId: string;
  recipient: string;
  from?: string;
  subject: string;
  type: string;
  status: "queued" | "processing" | "sent" | "delivered" | "delivery_delayed" | "bounced" | "complained" | "failed" | "suppressed";
  errorMessage?: string;
  sentAt?: string | Date;
  deliveredAt?: string | Date;
  deliveryDelayedAt?: string | Date;
  bouncedAt?: string | Date;
  complainedAt?: string | Date;
  openedAt?: string | Date;
  clickedAt?: string | Date;
  createdAt: string | Date;
  enquiryRef?: {
    _id: string;
    enquiryId: string;
    serviceCategory: string;
    customerName?: string;
  };
  customerRef?: {
    _id: string;
    name: string;
    email: string;
    phone?: string;
    emailStatus?: string;
  };
  events?: Array<{
    event: string;
    timestamp: string | Date;
    payload?: any;
  }>;
}

interface EmailDetailModalProps {
  email: EmailLogItem | null;
  onClose: () => void;
}

export function EmailDetailModal({ email, onClose }: EmailDetailModalProps) {
  if (!email) return null;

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-2xl bg-white rounded-3xl p-6 sm:p-8 shadow-2xl transition-all max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-3 pr-8">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0066FF] flex items-center justify-center font-bold flex-shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${getStatusBadge(
                    email.status
                  )}`}
                >
                  {email.status.replace("_", " ")}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 text-[10px] font-semibold">
                  {email.type}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-[#0A192F] mt-1 leading-snug line-clamp-2">
                {email.subject}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-gray-200 text-gray-400 hover:text-gray-700 hover:bg-gray-50 flex items-center justify-center transition-colors flex-shrink-0"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto py-5 space-y-5 text-xs text-gray-700 pr-1">
          {/* Failure Alert Banner (if failed/bounced) */}
          {email.errorMessage && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-red-800">
              <AlertOctagon className="w-4 h-4 mt-0.5 flex-shrink-0 text-red-600" />
              <div>
                <div className="font-bold">Delivery Notice / Error:</div>
                <div className="text-[11px] mt-0.5 leading-relaxed">{email.errorMessage}</div>
              </div>
            </div>
          )}

          {/* Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8FAFC] p-4 rounded-2xl border border-[#E2E8F0]">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                Recipient
              </span>
              <span className="font-mono font-bold text-[#0A192F] text-xs break-all">
                {email.recipient}
              </span>
              {email.customerRef && (
                <div className="text-[11px] text-gray-500 mt-0.5">
                  Customer: <span className="font-medium text-[#0A192F]">{email.customerRef.name}</span>
                </div>
              )}
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                Sender
              </span>
              <span className="font-medium text-gray-800 text-xs">
                {email.from || "IT Geek <onboarding@resend.dev>"}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                Sent At
              </span>
              <span className="font-medium text-gray-800 text-xs">
                {email.sentAt
                  ? new Date(email.sentAt).toLocaleString([], {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })
                  : new Date(email.createdAt).toLocaleString([], {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                Delivery Timestamp
              </span>
              <span className="font-medium text-gray-800 text-xs">
                {email.deliveredAt ? (
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {new Date(email.deliveredAt).toLocaleString([], {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                ) : email.deliveryDelayedAt ? (
                  <span className="text-amber-700 font-semibold flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Delayed: {new Date(email.deliveryDelayedAt).toLocaleTimeString()}
                  </span>
                ) : (
                  <span className="text-gray-400 italic">Not delivered yet</span>
                )}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                Associated Enquiry
              </span>
              {email.enquiryRef ? (
                <a
                  href={`/enquiries/${email.enquiryRef._id}`}
                  className="font-bold text-[#0066FF] hover:underline flex items-center gap-1"
                >
                  <span>{email.enquiryRef.enquiryId}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : (
                <span className="text-gray-400 italic">None</span>
              )}
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                Resend Email ID
              </span>
              <span className="font-mono text-[11px] text-gray-600 select-all break-all">
                {email.resendEmailId}
              </span>
            </div>
          </div>

          {/* Engagement Status (Opens & Clicks) */}
          <div className="flex items-center gap-6 bg-white p-3.5 rounded-xl border border-[#E2E8F0]">
            <div className="flex items-center gap-2">
              <Eye className={`w-4 h-4 ${email.openedAt ? "text-blue-600" : "text-gray-300"}`} />
              <div>
                <span className="text-[11px] font-semibold text-gray-700">Opened:</span>{" "}
                <span className="text-[11px] text-gray-500">
                  {email.openedAt
                    ? new Date(email.openedAt).toLocaleString([], {
                        dateStyle: "short",
                        timeStyle: "short",
                      })
                    : "No"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <MousePointer
                className={`w-4 h-4 ${email.clickedAt ? "text-emerald-600" : "text-gray-300"}`}
              />
              <div>
                <span className="text-[11px] font-semibold text-gray-700">Clicked:</span>{" "}
                <span className="text-[11px] text-gray-500">
                  {email.clickedAt
                    ? new Date(email.clickedAt).toLocaleString([], {
                        dateStyle: "short",
                        timeStyle: "short",
                      })
                    : "No"}
                </span>
              </div>
            </div>
          </div>

          {/* Webhook Event Timeline */}
          {email.events && email.events.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5">
                Delivery Event Timeline ({email.events.length})
              </h3>
              <div className="space-y-2">
                {email.events.map((evt, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 bg-gray-50 border border-gray-100 rounded-xl flex items-center justify-between text-[11px]"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#0066FF]"></span>
                      <span className="font-bold text-[#0A192F]">{evt.event}</span>
                    </div>
                    <span className="text-gray-400">
                      {new Date(evt.timestamp).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between">
          <a
            href="/email-history"
            className="text-xs font-semibold text-[#0066FF] hover:underline flex items-center gap-1"
          >
            <span>Open in Email History</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-xl transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
