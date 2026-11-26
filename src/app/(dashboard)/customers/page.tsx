"use client";

import React, { useState, useEffect } from "react";
import { Users, Search, ChevronLeft, ChevronRight, Eye, RefreshCw, Mail, Phone } from "lucide-react";

export default function CustomersPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchCustomers = async (page = 1) => {
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: String(page),
        limit: String(pagination.limit),
        search: search.trim(),
      });
      const res = await fetch(`/api/customers?${query.toString()}`);
      const data = await res.json();
      if (data.success) {
        setCustomers(data.customers);
        setPagination(data.pagination);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers(1);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchCustomers(1);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0A192F] tracking-tight">
            Customer Directory
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Consolidated profiles and historical records of every client
          </p>
        </div>

        <button
          onClick={() => fetchCustomers(pagination.page)}
          className="p-2.5 bg-white hover:bg-gray-50 text-[#0A192F] rounded-xl border border-[#E2E8F0] shadow-sm transition-all"
          title="Refresh"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-sm">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              placeholder="Search customers by name, normalized email, or phone number..."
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
      </div>

      {/* Customer Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 border-b border-[#E2E8F0] text-gray-500 uppercase font-bold tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Customer Name</th>
                <th className="py-3.5 px-4">Email Address</th>
                <th className="py-3.5 px-4">Phone Number</th>
                <th className="py-3.5 px-4">Total Enquiries</th>
                <th className="py-3.5 px-4">First Enquiry</th>
                <th className="py-3.5 px-4">Latest Enquiry</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {customers.length > 0 ? (
                customers.map((c) => (
                  <tr key={c._id} className="hover:bg-blue-50/30 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-[#0A192F]">
                      <a href={`/customers/${c._id}`} className="hover:text-[#0066FF]">
                        {c.name}
                      </a>
                    </td>
                    <td className="py-3.5 px-4 text-gray-600 font-mono text-[11px]">
                      {c.email}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600">
                      {c.phone || <span className="text-gray-300">—</span>}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-full bg-blue-50 text-[#0066FF] font-bold text-[11px]">
                        {c.totalEnquiries} {c.totalEnquiries === 1 ? "enquiry" : "enquiries"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-500">
                      {new Date(c.firstEnquiryDate).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-gray-500">
                      {new Date(c.lastEnquiryDate).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <a
                        href={`/customers/${c._id}`}
                        className="inline-flex items-center gap-1 bg-[#EBF3FF] hover:bg-blue-100 text-[#0066FF] font-semibold px-2.5 py-1.5 rounded-lg transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Profile</span>
                      </a>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    {loading ? "Loading customer directory..." : "No customers found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="py-3 px-4 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-gray-500">
          <div>
            Showing <strong>{customers.length}</strong> of <strong>{pagination.total}</strong> customers
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => fetchCustomers(pagination.page - 1)}
              className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-semibold">
              Page {pagination.page} of {pagination.totalPages || 1}
            </span>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => fetchCustomers(pagination.page + 1)}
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
