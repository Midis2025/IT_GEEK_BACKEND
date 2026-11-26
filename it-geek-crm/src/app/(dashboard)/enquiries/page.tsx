"use client";

import React, { useState, useEffect } from "react";
import {
  Inbox,
  Search,
  Filter,
  Download,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  RefreshCw,
  Eye,
} from "lucide-react";
import { SERVICE_CATEGORIES, ENQUIRY_STATUSES, ENQUIRY_PRIORITIES } from "@/types/constants";

export default function EnquiriesListPage() {
  const [enquiries, setEnquiries] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [selectedService, setSelectedService] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [selectedPriority, setSelectedPriority] = useState("all");
  const [loading, setLoading] = useState(true);

  const fetchEnquiries = async (page = 1) => {
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: String(page),
        limit: String(pagination.limit),
        search: search.trim(),
        service: selectedService,
        status: selectedStatus,
        priority: selectedPriority,
      });

      const res = await fetch(`/api/enquiries?${query.toString()}`);
      const data = await res.json();
      if (data.success) {
        setEnquiries(data.enquiries);
        setPagination(data.pagination);
      }
    } catch (err) {
      console.error("Failed to load enquiries", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEnquiries(1);
  }, [selectedService, selectedStatus, selectedPriority]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchEnquiries(1);
  };

  const handleExportCsv = () => {
    const query = new URLSearchParams({
      search: search.trim(),
      service: selectedService,
      status: selectedStatus,
      priority: selectedPriority,
      format: "csv",
    });
    window.open(`/api/enquiries?${query.toString()}`, "_blank");
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0A192F] tracking-tight">
            Customer Enquiries
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage, filter, assign and review all customer submissions
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleExportCsv}
            className="flex items-center gap-2 bg-white hover:bg-gray-50 text-[#0A192F] text-xs font-semibold px-4 py-2.5 rounded-xl border border-[#E2E8F0] shadow-sm transition-all"
          >
            <Download className="w-4 h-4 text-gray-500" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={() => fetchEnquiries(pagination.page)}
            className="p-2.5 bg-white hover:bg-gray-50 text-[#0A192F] rounded-xl border border-[#E2E8F0] shadow-sm transition-all"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-sm space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              placeholder="Search by Enquiry ID, customer name, email, phone, or issue description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
            />
          </div>
          <button
            type="submit"
            className="bg-[#0066FF] hover:bg-blue-700 text-white font-semibold text-xs px-5 py-2.5 rounded-xl transition-all shadow-sm"
          >
            Search
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
              Service Category
            </label>
            <select
              value={selectedService}
              onChange={(e) => setSelectedService(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
            >
              <option value="all">All Services</option>
              {SERVICE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
              Status
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
            >
              <option value="all">All Statuses</option>
              {ENQUIRY_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
              Priority
            </label>
            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs focus:ring-2 focus:ring-[#0066FF] focus:outline-none"
            >
              <option value="all">All Priorities</option>
              {ENQUIRY_PRIORITIES.map((pr) => (
                <option key={pr} value={pr}>
                  {pr}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Enquiries Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 border-b border-[#E2E8F0] text-gray-500 uppercase font-bold tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Enquiry ID</th>
                <th className="py-3.5 px-4">Customer Name</th>
                <th className="py-3.5 px-4">Email Address</th>
                <th className="py-3.5 px-4">Phone</th>
                <th className="py-3.5 px-4">Service Category</th>
                <th className="py-3.5 px-4">Submitted Date</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Priority</th>
                <th className="py-3.5 px-4">Assigned To</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {enquiries.length > 0 ? (
                enquiries.map((enq) => (
                  <tr key={enq._id} className="hover:bg-blue-50/30 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-[#0066FF]">
                      <a href={`/enquiries/${enq._id}`} className="hover:underline">
                        {enq.enquiryId}
                      </a>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#0A192F]">
                      {enq.customerName}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600 font-mono text-[11px]">
                      {enq.email}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600">
                      {enq.phone || <span className="text-gray-300">—</span>}
                    </td>
                    <td className="py-3.5 px-4 text-gray-800 font-medium max-w-[180px] truncate">
                      {enq.serviceCategory}
                    </td>
                    <td className="py-3.5 px-4 text-gray-500 whitespace-nowrap">
                      {new Date(enq.createdAt).toLocaleDateString([], {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                          enq.status === "New"
                            ? "bg-blue-100 text-blue-700"
                            : enq.status === "In Progress"
                            ? "bg-amber-100 text-amber-800"
                            : enq.status === "Waiting for Customer"
                            ? "bg-orange-100 text-orange-800"
                            : enq.status === "Contacted"
                            ? "bg-indigo-100 text-indigo-700"
                            : enq.status === "Resolved"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {enq.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`font-semibold ${
                          enq.priority === "Urgent"
                            ? "text-red-600 font-bold"
                            : enq.priority === "High"
                            ? "text-orange-600 font-bold"
                            : "text-gray-600"
                        }`}
                      >
                        {enq.priority}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-700">
                      {enq.assignedTo ? (
                        <span className="font-medium text-[#0A192F]">
                          {enq.assignedTo.name}
                        </span>
                      ) : (
                        <span className="text-gray-400 italic">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <a
                        href={`/enquiries/${enq._id}`}
                        className="inline-flex items-center gap-1 bg-[#EBF3FF] hover:bg-blue-100 text-[#0066FF] font-semibold px-2.5 py-1.5 rounded-lg transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </a>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-gray-400">
                    {loading ? "Loading enquiries..." : "No matching enquiries found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="py-3 px-4 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-gray-500">
          <div>
            Showing <strong>{enquiries.length}</strong> of <strong>{pagination.total}</strong> enquiries
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => fetchEnquiries(pagination.page - 1)}
              className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-semibold">
              Page {pagination.page} of {pagination.totalPages || 1}
            </span>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => fetchEnquiries(pagination.page + 1)}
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
