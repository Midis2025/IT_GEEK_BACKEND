"use client";

import React from "react";
import Link from "next/navigation";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Inbox,
  Users,
  CalendarClock,
  Mail,
  BarChart3,
  UserCheck,
  Settings,
  LogOut,
  ShieldAlert,
  ChevronRight,
  Menu,
  X,
} from "lucide-react";

interface SidebarProps {
  user: {
    name: string;
    email: string;
    role: string;
  };
  onLogout: () => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/enquiries", label: "Enquiries", icon: Inbox },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/followups", label: "Follow-ups", icon: CalendarClock },
  { href: "/email-history", label: "Email History", icon: Mail },
  { href: "/reports", label: "Reports & Analytics", icon: BarChart3 },
  { href: "/team", label: "Team Management", icon: UserCheck },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({ user, onLogout, mobileOpen, setMobileOpen }: SidebarProps) {
  const pathname = usePathname();

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0A192F] text-white select-none">
      {/* Brand Header */}
      <div className="h-20 flex items-center px-6 border-b border-white/10 justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0066FF] flex items-center justify-center font-bold text-lg text-white shadow-md">
            IT
          </div>
          <div>
            <div className="font-extrabold text-lg tracking-tight">
              IT <span className="text-[#0066FF]">GEEK</span>
            </div>
            <div className="text-[10px] text-gray-400 font-medium tracking-wider uppercase">
              CRM & Operations
            </div>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="md:hidden text-gray-400 hover:text-white"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 py-6 px-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? "bg-[#0066FF] text-white shadow-sm"
                  : "text-gray-300 hover:text-white hover:bg-white/5"
              }`}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span>{item.label}</span>
            </a>
          );
        })}
      </div>

      {/* User Footer Profile */}
      <div className="p-4 border-t border-white/10 bg-black/20">
        <div className="flex items-center justify-between">
          <div className="truncate mr-2">
            <div className="text-sm font-semibold truncate text-white">{user.name}</div>
            <div className="text-xs text-gray-400 truncate">{user.email}</div>
            <div className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-white/10 text-blue-300">
              {user.role}
            </div>
          </div>
          <button
            onClick={onLogout}
            title="Log Out"
            className="p-2 text-gray-400 hover:text-red-400 hover:bg-white/5 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden md:block w-64 h-screen sticky top-0 flex-shrink-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden bg-black/60 backdrop-blur-sm">
          <div className="w-72 h-full bg-[#0A192F] animate-in slide-in-from-left duration-200">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
