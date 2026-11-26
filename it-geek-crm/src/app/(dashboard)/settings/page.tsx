"use client";

import React, { useState, useEffect } from "react";
import { Settings, Shield, Mail, Building, Check, Loader2 } from "lucide-react";

export default function SettingsPage() {
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    async function loadSettings() {
      try {
        const res = await fetch("/api/settings");
        const json = await res.json();
        if (json.success) {
          setSettings(json.settings);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 3000);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#0066FF] mx-auto mb-2" />
        <span className="text-sm font-semibold text-gray-500">Loading settings...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl animate-in fade-in duration-200">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0A192F] tracking-tight">
          System Settings
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Configure business details, notification recipients, and security policies
        </p>
      </div>

      {savedSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold rounded-2xl flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>Settings successfully saved and applied.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Business Information Card */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm space-y-4">
          <h3 className="font-bold text-base text-[#0A192F] flex items-center gap-2">
            <Building className="w-4 h-4 text-[#0066FF]" />
            <span>Business Information</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Company Name</label>
              <input
                type="text"
                value={settings?.businessInfo?.name || ""}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    businessInfo: { ...settings.businessInfo, name: e.target.value },
                  })
                }
                className="w-full p-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">Support Phone</label>
              <input
                type="text"
                value={settings?.businessInfo?.phone || ""}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    businessInfo: { ...settings.businessInfo, phone: e.target.value },
                  })
                }
                className="w-full p-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">Support Email</label>
              <input
                type="email"
                value={settings?.businessInfo?.email || ""}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    businessInfo: { ...settings.businessInfo, email: e.target.value },
                  })
                }
                className="w-full p-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">Support Hours</label>
              <input
                type="text"
                value={settings?.businessInfo?.supportHours || ""}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    businessInfo: { ...settings.businessInfo, supportHours: e.target.value },
                  })
                }
                className="w-full p-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Email & Notification Configuration */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm space-y-4">
          <h3 className="font-bold text-base text-[#0A192F] flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#0066FF]" />
            <span>Email & Outbox Notifications</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-gray-700 mb-1">
                Admin Notification Recipient Email
              </label>
              <input
                type="email"
                value={settings?.emailSettings?.adminNotificationEmail || ""}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    emailSettings: {
                      ...settings.emailSettings,
                      adminNotificationEmail: e.target.value,
                    },
                  })
                }
                className="w-full p-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">Sender Email</label>
              <input
                type="text"
                value={settings?.emailSettings?.senderEmail || ""}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    emailSettings: {
                      ...settings.emailSettings,
                      senderEmail: e.target.value,
                    },
                  })
                }
                className="w-full p-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Security & MFA Policy */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm space-y-4">
          <h3 className="font-bold text-base text-[#0A192F] flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-600" />
            <span>Security & Authentication Policy</span>
          </h3>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-200">
              <div>
                <div className="font-bold text-gray-900">Mandatory TOTP MFA for Superadmin</div>
                <div className="text-gray-500">
                  Enforces authenticator verification before dashboard access is permitted.
                </div>
              </div>
              <span className="font-bold text-emerald-700 bg-emerald-100 px-3 py-1 rounded-full text-[10px] uppercase">
                Enforced
              </span>
            </div>

            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-200">
              <div>
                <div className="font-bold text-gray-900">Session Max Age</div>
                <div className="text-gray-500">Sessions expire after 24 hours of inactivity.</div>
              </div>
              <span className="font-mono font-bold text-gray-700">24 Hours</span>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="bg-[#0066FF] hover:bg-blue-700 text-white font-semibold px-6 py-2.5 rounded-xl shadow-sm transition-all text-xs disabled:opacity-50"
          >
            {saving ? "Saving Changes..." : "Save Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
