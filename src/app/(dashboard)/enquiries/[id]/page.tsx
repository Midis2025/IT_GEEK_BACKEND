"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Inbox,
  User,
  Mail,
  Phone,
  Clock,
  Calendar,
  AlertCircle,
  CheckCircle2,
  FileText,
  Send,
  Plus,
  ArrowLeft,
  CalendarClock,
  ShieldAlert,
  Loader2,
} from "lucide-react";
import { ENQUIRY_STATUSES, ENQUIRY_PRIORITIES } from "@/types/constants";

export default function EnquiryDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [data, setData] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState("");
  const [submittingNote, setSubmittingNote] = useState(false);

  // Follow-up modal state
  const [showFollowupModal, setShowFollowupModal] = useState(false);
  const [followupDate, setFollowupDate] = useState("");
  const [followupAssignedTo, setFollowupAssignedTo] = useState("");
  const [followupNotes, setFollowupNotes] = useState("");
  const [creatingFollowup, setCreatingFollowup] = useState(false);

  const fetchDetail = async () => {
    try {
      const [resEnq, resUsers] = await Promise.all([
        fetch(`/api/enquiries/${id}`),
        fetch("/api/users"),
      ]);

      const jsonEnq = await resEnq.json();
      const jsonUsers = await resUsers.json();

      if (jsonEnq.success) {
        setData(jsonEnq);
      }
      if (jsonUsers.success) {
        setUsers(jsonUsers.users);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) fetchDetail();
  }, [id]);

  const handleUpdate = async (field: string, value: any) => {
    try {
      const res = await fetch(`/api/enquiries/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: value }),
      });
      if (res.ok) {
        fetchDetail();
      }
    } catch (e) {
      console.error("Update failed", e);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSubmittingNote(true);
    try {
      const res = await fetch(`/api/enquiries/${id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: noteText.trim() }),
      });
      if (res.ok) {
        setNoteText("");
        fetchDetail();
      }
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleCreateFollowup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followupDate || !followupAssignedTo) return;
    setCreatingFollowup(true);
    try {
      const res = await fetch("/api/followups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enquiryId: enquiry._id,
          customerId: enquiry.customer._id,
          assignedTo: followupAssignedTo,
          dueDate: new Date(followupDate).toISOString(),
          notes: followupNotes.trim() || undefined,
        }),
      });
      if (res.ok) {
        setShowFollowupModal(false);
        setFollowupDate("");
        setFollowupNotes("");
        fetchDetail();
      }
    } finally {
      setCreatingFollowup(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#0066FF] mx-auto mb-2" />
        <span className="text-sm font-semibold text-gray-500">Loading enquiry details...</span>
      </div>
    );
  }

  if (!data?.enquiry) {
    return (
      <div className="py-12 text-center bg-white rounded-2xl border border-gray-200">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
        <h3 className="text-lg font-bold text-[#0A192F]">Enquiry Not Found</h3>
        <p className="text-sm text-gray-500 mt-1">This enquiry does not exist or has been removed.</p>
        <button
          onClick={() => router.push("/enquiries")}
          className="mt-4 bg-[#0066FF] text-white px-4 py-2 rounded-xl text-xs font-semibold"
        >
          Back to Enquiries
        </button>
      </div>
    );
  }

  const { enquiry, activities = [], followups = [], emailLogs = [] } = data;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => router.push("/enquiries")}
          className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#0A192F] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to All Enquiries</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setFollowupAssignedTo(enquiry.assignedTo?._id || (users[0]?._id ?? ""));
              setShowFollowupModal(true);
            }}
            className="flex items-center gap-1.5 bg-[#0066FF] hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-sm transition-all"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>Schedule Follow-up</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Customer info & Enquiry Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Customer Information Card */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-gray-100">
            <h3 className="font-bold text-base text-[#0A192F]">Customer Profile</h3>
            <a
              href={`/customers/${enquiry.customer?._id || enquiry.customer}`}
              className="text-xs text-[#0066FF] hover:underline font-semibold"
            >
              View Full History &rarr;
            </a>
          </div>

          <div className="mt-4 space-y-3.5 text-xs">
            <div>
              <span className="block text-[11px] font-bold text-gray-400 uppercase">Name</span>
              <span className="text-sm font-bold text-[#0A192F]">{enquiry.customerName}</span>
            </div>

            <div>
              <span className="block text-[11px] font-bold text-gray-400 uppercase">Email</span>
              <span className="text-sm font-mono text-[#0A192F] select-all break-all">
                {enquiry.email}
              </span>
            </div>

            <div>
              <span className="block text-[11px] font-bold text-gray-400 uppercase">Phone</span>
              <span className="text-sm text-[#0A192F]">
                {enquiry.phone || <span className="text-gray-400 italic">Not provided</span>}
              </span>
            </div>

            <div className="pt-2">
              <span className="block text-[11px] font-bold text-gray-400 uppercase mb-1">
                Source Channel
              </span>
              <span className="px-2.5 py-1 rounded-md bg-gray-100 text-gray-700 font-semibold text-[11px]">
                {enquiry.source || "Website Form"}
              </span>
            </div>
          </div>
        </div>

        {/* Enquiry Details Card */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-100 gap-2">
            <div>
              <div className="text-xs text-gray-400 font-semibold">Enquiry Reference</div>
              <h2 className="text-2xl font-extrabold text-[#0066FF] tracking-tight">
                {enquiry.enquiryId}
              </h2>
            </div>
            <div className="text-xs text-gray-400">
              Submitted: {new Date(enquiry.createdAt).toLocaleString()}
            </div>
          </div>

          {/* Quick CRM Management Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-5 bg-gray-50/70 p-4 rounded-xl border border-gray-200">
            <div>
              <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                Status
              </label>
              <select
                value={enquiry.status}
                onChange={(e) => handleUpdate("status", e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs font-semibold text-[#0A192F] focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
              >
                {ENQUIRY_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                Priority
              </label>
              <select
                value={enquiry.priority}
                onChange={(e) => handleUpdate("priority", e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs font-semibold text-[#0A192F] focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
              >
                {ENQUIRY_PRIORITIES.map((pr) => (
                  <option key={pr} value={pr}>
                    {pr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                Assigned Specialist
              </label>
              <select
                value={enquiry.assignedTo?._id || ""}
                onChange={(e) => handleUpdate("assignedTo", e.target.value || null)}
                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs font-semibold text-[#0A192F] focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Requested Service and Issue Description */}
          <div className="space-y-4">
            <div>
              <span className="block text-[11px] font-bold text-gray-400 uppercase mb-1">
                Requested Service Category
              </span>
              <div className="inline-block px-3 py-1 bg-blue-50 text-[#0066FF] rounded-lg text-sm font-bold border border-blue-100">
                {enquiry.serviceCategory}
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-bold text-gray-400 uppercase mb-1.5">
                Customer Issue Description
              </span>
              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 text-sm text-[#0A192F] leading-relaxed whitespace-pre-wrap">
                {enquiry.issueDescription}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Internal Notes & Follow-ups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Internal Notes Card */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <h3 className="font-bold text-base text-[#0A192F] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0066FF]" />
                <span>Internal Staff Notes</span>
              </h3>
              <span className="text-xs text-gray-400 font-semibold">
                {enquiry.internalNotes?.length || 0} notes
              </span>
            </div>

            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {enquiry.internalNotes && enquiry.internalNotes.length > 0 ? (
                enquiry.internalNotes.map((note: any, idx: number) => (
                  <div key={idx} className="p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs">
                    <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">{note.note}</p>
                    <div className="mt-2 text-[10px] text-gray-400 font-medium">
                      By <strong>{note.authorName}</strong> &bull; {new Date(note.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-xs text-gray-400">
                  No internal notes yet. Use the box below to log remarks.
                </div>
              )}
            </div>
          </div>

          <form onSubmit={handleAddNote} className="mt-4 pt-4 border-t border-gray-100">
            <textarea
              rows={2}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Add an internal note visible only to staff..."
              required
              className="w-full p-2.5 text-xs border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none resize-none"
            />
            <div className="flex justify-end mt-2">
              <button
                type="submit"
                disabled={submittingNote || !noteText.trim()}
                className="bg-[#0A192F] hover:bg-[#0066FF] text-white text-xs font-semibold px-4 py-2 rounded-xl transition-colors disabled:opacity-50"
              >
                {submittingNote ? "Adding..." : "Add Note"}
              </button>
            </div>
          </form>
        </div>

        {/* Scheduled Follow-ups Card */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
            <h3 className="font-bold text-base text-[#0A192F] flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-amber-500" />
              <span>Scheduled Follow-ups</span>
            </h3>
            <span className="text-xs text-gray-400 font-semibold">
              {followups.length} scheduled
            </span>
          </div>

          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {followups.length > 0 ? (
              followups.map((f: any) => {
                const isOverdue = f.status === "pending" && new Date(f.dueDate) < new Date();
                return (
                  <div
                    key={f._id}
                    className={`p-3.5 rounded-xl border text-xs ${
                      isOverdue
                        ? "bg-red-50/50 border-red-200"
                        : f.status === "completed"
                        ? "bg-emerald-50/40 border-emerald-200"
                        : "bg-gray-50 border-gray-200"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-gray-900">
                        Due: {new Date(f.dueDate).toLocaleString()}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          f.status === "completed"
                            ? "bg-emerald-100 text-emerald-800"
                            : isOverdue
                            ? "bg-red-100 text-red-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {isOverdue ? "OVERDUE" : f.status.toUpperCase()}
                      </span>
                    </div>
                    {f.notes && <p className="text-gray-700 mt-1">{f.notes}</p>}
                    <div className="text-[10px] text-gray-400 mt-2">
                      Assigned to: <strong>{f.assignedTo?.name || "Technician"}</strong>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-10 text-center text-xs text-gray-400">
                No follow-ups currently scheduled for this enquiry.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Activity Timeline Card */}
      <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm">
        <h3 className="font-bold text-base text-[#0A192F] mb-4">Activity & Audit Timeline</h3>
        <div className="space-y-4">
          {activities.length > 0 ? (
            activities.map((act: any) => (
              <div key={act._id} className="flex items-start gap-3 text-xs border-l-2 border-blue-500 pl-4 py-1">
                <div>
                  <div className="font-semibold text-gray-900">{act.details}</div>
                  <div className="text-[11px] text-gray-400 mt-0.5">
                    {new Date(act.timestamp).toLocaleString()} &bull; Actor: {act.actor?.name || "System"} ({act.actor?.type})
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-xs text-gray-400 py-4">No audit logs recorded.</div>
          )}
        </div>
      </div>

      {/* Follow-up Modal */}
      {showFollowupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-150">
            <h3 className="text-lg font-bold text-[#0A192F] mb-1">Schedule Follow-up</h3>
            <p className="text-xs text-gray-500 mb-4">Set a callback or task reminder for this enquiry</p>

            <form onSubmit={handleCreateFollowup} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Due Date & Time</label>
                <input
                  type="datetime-local"
                  required
                  value={followupDate}
                  onChange={(e) => setFollowupDate(e.target.value)}
                  className="w-full p-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Assign Specialist</label>
                <select
                  required
                  value={followupAssignedTo}
                  onChange={(e) => setFollowupAssignedTo(e.target.value)}
                  className="w-full p-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
                >
                  {users.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Follow-up Notes</label>
                <textarea
                  rows={3}
                  value={followupNotes}
                  onChange={(e) => setFollowupNotes(e.target.value)}
                  placeholder="e.g. Call client back to test Teams audio setup..."
                  className="w-full p-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFollowupModal(false)}
                  className="px-4 py-2 border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingFollowup}
                  className="bg-[#0066FF] hover:bg-blue-700 text-white px-5 py-2 rounded-xl font-semibold transition-colors"
                >
                  {creatingFollowup ? "Scheduling..." : "Save Follow-up"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
