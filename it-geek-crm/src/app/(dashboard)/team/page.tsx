"use client";

import React, { useState, useEffect } from "react";
import { UserCheck, Mail, Shield, UserPlus, RefreshCw, X, AlertCircle } from "lucide-react";
import { ROLES, Role } from "@/types/constants";

export default function TeamManagementPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Invite modal
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("Support Agent");
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteSuccessLink, setInviteSuccessLink] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const fetchTeam = async () => {
    setLoading(true);
    try {
      const [resUsers, resInv] = await Promise.all([
        fetch("/api/users"),
        fetch("/api/invitations"),
      ]);
      const dataUsers = await resUsers.json();
      const dataInv = await resInv.json();

      if (dataUsers.success) setUsers(dataUsers.users);
      if (dataInv.success) setInvitations(dataInv.invitations);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeam();
  }, []);

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    setInviteSuccessLink(null);
    setInviteLoading(true);

    try {
      const res = await fetch("/api/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send invitation.");

      setInviteSuccessLink(data.invitation.invitationLink);
      setInviteEmail("");
      fetchTeam();
    } catch (err: any) {
      setInviteError(err.message || "Failed to invite employee.");
    } finally {
      setInviteLoading(false);
    }
  };

  const handleRevokeInvitation = async (id: string) => {
    try {
      await fetch(`/api/invitations/${id}`, { method: "DELETE" });
      fetchTeam();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0A192F] tracking-tight">
            Team Management
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage staff members, roles, permissions, and pending invitations
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setInviteError(null);
              setInviteSuccessLink(null);
              setShowInviteModal(true);
            }}
            className="flex items-center gap-1.5 bg-[#0066FF] hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-sm transition-all"
          >
            <UserPlus className="w-4 h-4" />
            <span>Invite Employee</span>
          </button>
          <button
            onClick={fetchTeam}
            className="p-2.5 bg-white hover:bg-gray-50 text-[#0A192F] rounded-xl border border-[#E2E8F0] shadow-sm transition-all"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Active Team Members */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        <div className="p-5 border-b border-[#E2E8F0]">
          <h3 className="font-bold text-base text-[#0A192F]">Active Team Members ({users.length})</h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 border-b border-[#E2E8F0] text-gray-500 uppercase font-bold tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Name</th>
                <th className="py-3.5 px-4">Email</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">MFA Status</th>
                <th className="py-3.5 px-4">Account Status</th>
                <th className="py-3.5 px-4">Last Login</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-blue-50/30 transition-colors">
                  <td className="py-3.5 px-4 font-bold text-[#0A192F]">{u.name}</td>
                  <td className="py-3.5 px-4 font-mono text-[11px] text-gray-600">{u.email}</td>
                  <td className="py-3.5 px-4">
                    <span className="px-2.5 py-0.5 rounded-md font-bold text-[10px] bg-blue-50 text-[#0066FF] border border-blue-100 uppercase">
                      {u.role}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    {u.mfaEnabled ? (
                      <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-semibold text-[10px]">
                        Enabled
                      </span>
                    ) : (
                      <span className="text-gray-400 italic">Disabled</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                        u.isActive ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                      }`}
                    >
                      {u.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-gray-500">
                    {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : "Never"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pending Invitations */}
      {invitations.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0]">
            <h3 className="font-bold text-base text-[#0A192F]">Pending Invitations ({invitations.length})</h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50/80 border-b border-[#E2E8F0] text-gray-500 uppercase font-bold tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Invited Email</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Invited By</th>
                  <th className="py-3.5 px-4">Expires At</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {invitations.map((inv) => (
                  <tr key={inv._id} className="hover:bg-blue-50/30 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-gray-800">{inv.email}</td>
                    <td className="py-3.5 px-4 font-semibold text-gray-700">{inv.role}</td>
                    <td className="py-3.5 px-4 text-gray-600">{inv.invitedBy?.name || "Admin"}</td>
                    <td className="py-3.5 px-4 text-gray-500">
                      {new Date(inv.expiresAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          inv.status === "pending"
                            ? "bg-amber-100 text-amber-800"
                            : inv.status === "accepted"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {inv.status === "pending" && (
                        <button
                          onClick={() => handleRevokeInvitation(inv._id)}
                          className="text-xs text-red-600 hover:underline font-semibold"
                        >
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#0A192F]">Invite Employee</h3>
              <button
                onClick={() => setShowInviteModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {inviteError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl mb-4">
                {inviteError}
              </div>
            )}

            {inviteSuccessLink ? (
              <div className="space-y-4">
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium">
                  Invitation created and email queued in outbox! You can also copy the direct invitation link:
                </div>
                <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-xl font-mono text-[11px] text-gray-700 select-all break-all">
                  {inviteSuccessLink}
                </div>
                <button
                  onClick={() => setShowInviteModal(false)}
                  className="w-full bg-[#0066FF] text-white py-2.5 rounded-xl font-semibold text-xs"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleSendInvite} className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Employee Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="technician@itgeek.com.au"
                    className="w-full p-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Assigned Role
                  </label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as Role)}
                    className="w-full p-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none font-semibold text-gray-800"
                  >
                    {ROLES.filter((r) => r !== "Superadmin").map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowInviteModal(false)}
                    className="px-4 py-2 border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={inviteLoading}
                    className="bg-[#0066FF] hover:bg-blue-700 text-white px-5 py-2 rounded-xl font-semibold transition-colors"
                  >
                    {inviteLoading ? "Sending..." : "Send Invitation"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
