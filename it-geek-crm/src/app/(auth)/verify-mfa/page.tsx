"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, ArrowRight, AlertCircle, Loader2, KeyRound } from "lucide-react";

export default function VerifyMfaPage() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tempToken, setTempToken] = useState<string | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem("mfa_temp_token");
    if (!stored) {
      router.replace("/login");
    } else {
      setTempToken(stored);
    }
  }, [router]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempToken) return;

    setError(null);
    setLoading(true);

    try {
      if (useRecovery) {
        const res = await fetch("/api/auth/mfa/recovery", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recoveryCode: recoveryCode.trim(), tempToken }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Recovery verification failed.");

        sessionStorage.removeItem("mfa_temp_token");
        router.push("/dashboard");
      } else {
        const res = await fetch("/api/auth/mfa/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: token.trim(), tempToken }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Invalid authenticator code.");

        sessionStorage.removeItem("mfa_temp_token");
        router.push("/dashboard");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#0066FF] text-white shadow-lg mb-4">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-[#0A192F]">
          Two-Factor Authentication
        </h2>
        <p className="mt-1 text-sm text-[#475569]">
          {useRecovery
            ? "Enter an unused 8-character recovery code"
            : "Enter the 6-digit code from your authenticator app"}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 shadow-xl rounded-2xl border border-[#E2E8F0] sm:px-10">
          {error && (
            <div className="mb-5 p-3.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-600 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleVerify} className="space-y-5">
            {useRecovery ? (
              <div>
                <label className="block text-xs font-semibold text-[#0A192F] mb-1.5 uppercase tracking-wider">
                  Recovery Code
                </label>
                <input
                  type="text"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  placeholder="e.g. ABCD-1234"
                  required
                  className="w-full px-4 py-3 bg-white border border-[#E2E8F0] rounded-xl text-center text-lg font-mono font-bold tracking-widest focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-[#0A192F] mb-1.5 uppercase tracking-wider">
                  6-Digit Authenticator Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={token}
                  onChange={(e) => setToken(e.target.value.replace(/\D/g, ""))}
                  placeholder="000000"
                  required
                  autoFocus
                  className="w-full px-4 py-3 bg-white border border-[#E2E8F0] rounded-xl text-center text-2xl font-mono font-bold tracking-widest focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading || (!useRecovery && token.length !== 6)}
              className="w-full bg-[#0066FF] hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <span>Verify & Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-gray-100 text-center">
            <button
              type="button"
              onClick={() => {
                setUseRecovery(!useRecovery);
                setError(null);
              }}
              className="text-xs text-[#0066FF] hover:underline font-semibold"
            >
              {useRecovery
                ? "Use 6-digit Authenticator Code instead"
                : "Lost access to your device? Use a Recovery Code"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
