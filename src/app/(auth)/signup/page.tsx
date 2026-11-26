"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldAlert,
  ShieldCheck,
  KeyRound,
  Copy,
  Check,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Eye,
  EyeOff,
  User,
  Mail,
  Lock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface PasswordValidation {
  length: boolean;
  uppercase: boolean;
  lowercase: boolean;
  number: boolean;
  special: boolean;
}

export default function SignupPage() {
  const router = useRouter();

  // Page initialization & routing guard
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [step, setStep] = useState<"register" | "mfa" | "recovery">("register");

  // Registration Form State
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Validation & UI State
  const [fieldErrors, setFieldErrors] = useState<{ [key: string]: string }>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // MFA Enrollment State
  const [tempToken, setTempToken] = useState<string>("");
  const [mfaData, setMfaData] = useState<{
    secretBase32: string;
    otpauthUri: string;
    qrCodeDataUrl: string;
    recoveryCodes: string[];
  } | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [mfaLoading, setMfaLoading] = useState(false);

  // Recovery Codes Copy State
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Server-side check: whether initial Superadmin registration is allowed
  useEffect(() => {
    async function verifySetupStatus() {
      try {
        const res = await fetch("/api/auth/setup-status");
        if (!res.ok) {
          throw new Error("Unable to verify initial setup status.");
        }
        const data = await res.json();
        // If a Superadmin already exists or setup is marked complete, redirect to /login
        if (data.setupRequired === false) {
          router.replace("/login");
          return;
        }
      } catch (err: any) {
        setGeneralError("Could not connect to CRM backend. Please ensure the database is accessible.");
      } finally {
        setCheckingStatus(false);
      }
    }
    verifySetupStatus();
  }, [router]);

  // Real-time password complexity rules evaluation
  const passwordRules: PasswordValidation = {
    length: password.length >= 10,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };

  const isPasswordValid = Object.values(passwordRules).every(Boolean);

  const validateForm = () => {
    const errors: { [key: string]: string } = {};

    if (!name.trim() || name.trim().length < 2) {
      errors.name = "Full name must be at least 2 characters.";
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() || !emailRegex.test(email.trim())) {
      errors.email = "Please enter a valid work email address.";
    }

    if (!isPasswordValid) {
      errors.password = "Password does not meet the security complexity requirements.";
    }

    if (password !== confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    if (!validateForm()) return;

    setLoading(true);

    try {
      const res = await fetch("/api/auth/initial-setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          confirmPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to create superadmin account.");
      }

      setTempToken(data.tempToken);
      setMfaData(data.mfa);
      setStep("mfa");
    } catch (err: any) {
      setGeneralError(err.message || "An unexpected error occurred during signup.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setMfaError(null);

    if (totpCode.trim().length !== 6) {
      setMfaError("Please enter a valid 6-digit verification code.");
      return;
    }

    setMfaLoading(true);

    try {
      const res = await fetch("/api/auth/setup-mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tempToken,
          totpCode: totpCode.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Invalid verification code.");
      }

      // Move to recovery codes review step
      setStep("recovery");
    } catch (err: any) {
      setMfaError(err.message || "Failed to verify authenticator code.");
    } finally {
      setMfaLoading(false);
    }
  };

  const copyCodesToClipboard = () => {
    if (!mfaData) return;
    navigator.clipboard.writeText(mfaData.recoveryCodes.join("\n"));
    setCopiedCodes(true);
    setTimeout(() => setCopiedCodes(false), 3000);
  };

  const copySecretToClipboard = () => {
    if (!mfaData) return;
    navigator.clipboard.writeText(mfaData.secretBase32);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 3000);
  };

  if (checkingStatus) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-[#0066FF] border-t-transparent rounded-full animate-spin"></div>
          <span className="text-sm font-semibold text-[#0A192F]">
            Checking registration availability...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-12 px-4 sm:px-6 lg:px-8 flex flex-col justify-center">
      <div className="max-w-xl mx-auto w-full">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#0A192F] text-white font-extrabold text-2xl shadow-lg mb-4">
            IT
          </div>
          <h1 className="text-3xl font-extrabold text-[#0A192F] tracking-tight">
            IT <span className="text-[#0066FF]">GEEK</span> CRM
          </h1>
          <h2 className="text-lg font-semibold text-[#475569] mt-1">
            Create Superadmin Account
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            {step === "register" && "First-time setup: Initialize the primary administrator account"}
            {step === "mfa" && "Step 2 of 2: Mandatory Two-Factor Authentication (TOTP)"}
            {step === "recovery" && "Setup Complete: Save Emergency Recovery Codes"}
          </p>
        </div>

        {/* Setup Card */}
        <div className="bg-white p-8 rounded-2xl border border-[#E2E8F0] shadow-xl">
          {/* General Error Banner */}
          {generalError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl flex items-start gap-3">
              <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-600 mt-0.5" />
              <div>
                <p className="font-semibold">Registration Notice</p>
                <p className="text-xs mt-0.5">{generalError}</p>
              </div>
            </div>
          )}

          {/* STEP 1: REGISTRATION FORM */}
          {step === "register" && (
            <form onSubmit={handleRegister} className="space-y-5">
              <div className="p-3.5 bg-blue-50 border border-blue-200 text-blue-900 rounded-xl text-xs leading-relaxed">
                Welcome to IT Geek CRM. No superadmin account exists in the database. Complete this form to initialize the primary administrator account.
              </div>

              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold text-[#0A192F] mb-1.5 uppercase tracking-wider">
                  Superadmin Full Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (fieldErrors.name) setFieldErrors({ ...fieldErrors, name: "" });
                    }}
                    required
                    placeholder="e.g. Alex Henderson"
                    className={`w-full pl-10 pr-4 py-2.5 bg-white border ${
                      fieldErrors.name ? "border-red-400 ring-1 ring-red-400" : "border-[#E2E8F0]"
                    } rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0066FF] transition-all`}
                  />
                </div>
                {fieldErrors.name && (
                  <p className="text-xs text-red-600 mt-1 font-medium">{fieldErrors.name}</p>
                )}
              </div>

              {/* Work Email */}
              <div>
                <label className="block text-xs font-semibold text-[#0A192F] mb-1.5 uppercase tracking-wider">
                  Work Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: "" });
                    }}
                    required
                    placeholder="superadmin@itgeek.com.au"
                    className={`w-full pl-10 pr-4 py-2.5 bg-white border ${
                      fieldErrors.email ? "border-red-400 ring-1 ring-red-400" : "border-[#E2E8F0]"
                    } rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0066FF] transition-all`}
                  />
                </div>
                {fieldErrors.email && (
                  <p className="text-xs text-red-600 mt-1 font-medium">{fieldErrors.email}</p>
                )}
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-semibold text-[#0A192F] mb-1.5 uppercase tracking-wider">
                  Master Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors({ ...fieldErrors, password: "" });
                    }}
                    required
                    placeholder="Min 10 characters with symbols & numbers"
                    className={`w-full pl-10 pr-11 py-2.5 bg-white border ${
                      fieldErrors.password ? "border-red-400 ring-1 ring-red-400" : "border-[#E2E8F0]"
                    } rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0066FF] transition-all font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Password Strength Checklist */}
                <div className="mt-2.5 p-3 bg-gray-50 rounded-xl border border-gray-200 grid grid-cols-2 gap-1.5 text-[11px]">
                  <div className={`flex items-center gap-1.5 ${passwordRules.length ? "text-emerald-700 font-semibold" : "text-gray-500"}`}>
                    <CheckCircle2 className={`w-3.5 h-3.5 ${passwordRules.length ? "text-emerald-600" : "text-gray-300"}`} />
                    <span>At least 10 chars</span>
                  </div>
                  <div className={`flex items-center gap-1.5 ${passwordRules.uppercase ? "text-emerald-700 font-semibold" : "text-gray-500"}`}>
                    <CheckCircle2 className={`w-3.5 h-3.5 ${passwordRules.uppercase ? "text-emerald-600" : "text-gray-300"}`} />
                    <span>Uppercase letter</span>
                  </div>
                  <div className={`flex items-center gap-1.5 ${passwordRules.lowercase ? "text-emerald-700 font-semibold" : "text-gray-500"}`}>
                    <CheckCircle2 className={`w-3.5 h-3.5 ${passwordRules.lowercase ? "text-emerald-600" : "text-gray-300"}`} />
                    <span>Lowercase letter</span>
                  </div>
                  <div className={`flex items-center gap-1.5 ${passwordRules.number ? "text-emerald-700 font-semibold" : "text-gray-500"}`}>
                    <CheckCircle2 className={`w-3.5 h-3.5 ${passwordRules.number ? "text-emerald-600" : "text-gray-300"}`} />
                    <span>Number (0-9)</span>
                  </div>
                  <div className={`flex items-center gap-1.5 col-span-2 ${passwordRules.special ? "text-emerald-700 font-semibold" : "text-gray-500"}`}>
                    <CheckCircle2 className={`w-3.5 h-3.5 ${passwordRules.special ? "text-emerald-600" : "text-gray-300"}`} />
                    <span>Special symbol (!@#$%^&*)</span>
                  </div>
                </div>

                {fieldErrors.password && (
                  <p className="text-xs text-red-600 mt-1 font-medium">{fieldErrors.password}</p>
                )}
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-xs font-semibold text-[#0A192F] mb-1.5 uppercase tracking-wider">
                  Confirm Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (fieldErrors.confirmPassword) setFieldErrors({ ...fieldErrors, confirmPassword: "" });
                    }}
                    required
                    placeholder="Re-enter your password"
                    className={`w-full pl-10 pr-11 py-2.5 bg-white border ${
                      fieldErrors.confirmPassword ? "border-red-400 ring-1 ring-red-400" : "border-[#E2E8F0]"
                    } rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0066FF] transition-all font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.confirmPassword && (
                  <p className="text-xs text-red-600 mt-1 font-medium">{fieldErrors.confirmPassword}</p>
                )}
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#0066FF] hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-70 mt-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Creating Superadmin Account...</span>
                  </>
                ) : (
                  <>
                    <span>Continue to MFA Enrollment</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {/* Back to Sign In Link */}
              <div className="pt-2 text-center">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#0066FF] font-medium transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Already configured? Back to Sign In</span>
                </Link>
              </div>
            </form>
          )}

          {/* STEP 2: MFA ENROLLMENT (QR CODE & CODE VERIFICATION) */}
          {step === "mfa" && mfaData && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs leading-relaxed">
                Superadmin account created successfully. In accordance with security requirements, Two-Factor Authentication (TOTP) is mandatory for all administrator access.
              </div>

              {/* QR Code and Secret */}
              <div className="text-center bg-gray-50 p-6 rounded-2xl border border-[#E2E8F0]">
                <div className="inline-block p-3 bg-white border border-gray-200 rounded-2xl shadow-sm mb-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={mfaData.qrCodeDataUrl}
                    alt="MFA QR Code"
                    className="w-48 h-48 mx-auto"
                  />
                </div>
                <p className="text-xs text-gray-600 mb-1">
                  Scan this QR code using <strong>Google Authenticator</strong>, <strong>Microsoft Authenticator</strong>, or <strong>1Password</strong>.
                </p>
                <div className="mt-2 flex items-center justify-center gap-2">
                  <span className="text-xs text-gray-500">Secret key:</span>
                  <code className="text-xs font-mono font-bold text-[#0066FF] bg-blue-50 px-2 py-1 rounded border border-blue-200 select-all">
                    {mfaData.secretBase32}
                  </code>
                  <button
                    type="button"
                    onClick={copySecretToClipboard}
                    className="text-xs text-[#0066FF] hover:underline flex items-center gap-1 font-semibold"
                  >
                    {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSecret ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>

              {/* Verification Form */}
              <form onSubmit={handleVerifyMfa} className="space-y-4">
                {mfaError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                    <span>{mfaError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#0A192F] mb-1.5 uppercase tracking-wider text-center">
                    Enter the 6-Digit Authenticator Code
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    pattern="[0-9]{6}"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={totpCode}
                    onChange={(e) => {
                      setTotpCode(e.target.value.replace(/\D/g, ""));
                      if (mfaError) setMfaError(null);
                    }}
                    required
                    placeholder="000000"
                    className="w-full max-w-[200px] mx-auto block text-center font-mono font-bold text-2xl tracking-[0.4em] py-2.5 px-3 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={mfaLoading || totpCode.length !== 6}
                  className="w-full bg-[#0066FF] hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-60"
                >
                  {mfaLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Verifying TOTP Code...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-5 h-5" />
                      <span>Verify & Complete Registration</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          {/* STEP 3: SETUP COMPLETE & RECOVERY CODES */}
          {step === "recovery" && mfaData && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-sm font-medium flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">MFA Successfully Configured!</p>
                  <p className="text-xs text-emerald-800 mt-1">
                    Your Superadmin account is fully initialized and secured. Save your backup recovery codes below before signing in.
                  </p>
                </div>
              </div>

              {/* Recovery Codes Grid */}
              <div className="border border-amber-200 bg-amber-50/50 p-5 rounded-2xl">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-700" />
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-900">
                      Emergency Recovery Codes (Single-Use)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={copyCodesToClipboard}
                    className="text-xs bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1 shadow-2xs"
                  >
                    {copiedCodes ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCodes ? "Copied All" : "Copy Codes"}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                  {mfaData.recoveryCodes.map((code, idx) => (
                    <div
                      key={idx}
                      className="p-2 bg-white rounded-lg border border-amber-200 text-center font-bold text-gray-800 shadow-2xs"
                    >
                      {code}
                    </div>
                  ))}
                </div>

                <p className="text-[11px] text-amber-800 mt-3 leading-relaxed">
                  Store these recovery codes in an offline password manager. Each code can be used once to access your account if your authenticator device is lost.
                </p>
              </div>

              <button
                type="button"
                onClick={() => router.push("/login?setup=success")}
                className="w-full bg-[#0066FF] hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all"
              >
                <span>Proceed to Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
