"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { UserCheck, Lock, ArrowRight, AlertCircle, Loader2 } from "lucide-react";

function AcceptInvitationForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [invitationInfo, setInvitationInfo] = useState<{ email: string; role: string } | null>(null);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function verifyToken() {
      if (!token) {
        setError("Missing invitation token.");
        setChecking(false);
        return;
      }
      try {
        const res = await fetch(`/api/auth/invitation?token=${token}`);
        const data = await res.json();
        if (data.valid) {
          setInvitationInfo({ email: data.email, role: data.role });
        } else {
          setError(data.error || "Invalid or expired invitation link.");
        }
      } catch {
        setError("Failed to verify invitation token.");
      } finally {
        setChecking(false);
      }
    }
    verifyToken();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/invitation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, name, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to accept invitation.");
      }

      router.push("/login");
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <div className="text-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-[#0066FF] mx-auto mb-3" />
        <span className="text-sm font-semibold text-gray-600">Verifying invitation...</span>
      </div>
    );
  }

  return (
    <div className="bg-white py-8 px-6 shadow-xl rounded-2xl border border-[#E2E8F0] sm:px-10">
      {error && (
        <div className="mb-5 p-3.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-600 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {invitationInfo && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-xs text-blue-900 mb-4">
            Creating account for <strong>{invitationInfo.email}</strong> with role <strong>{invitationInfo.role}</strong>.
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0A192F] mb-1">
              Your Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0A192F] mb-1">
              Create Password (Min 10 chars with uppercase, lowercase, number, symbol)
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0A192F] mb-1">
              Confirm Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 bg-[#0066FF] hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-70"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Activating account...</span>
              </>
            ) : (
              <>
                <span>Activate Account</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
}

export default function AcceptInvitationPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center mb-6">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#0066FF] text-white shadow-md mb-3">
          <UserCheck className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-bold text-[#0A192F]">Accept Employee Invitation</h2>
        <p className="text-sm text-gray-500 mt-1">Set up your password to join the team</p>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4">
        <Suspense fallback={<div>Loading invitation...</div>}>
          <AcceptInvitationForm />
        </Suspense>
      </div>
    </div>
  );
}
