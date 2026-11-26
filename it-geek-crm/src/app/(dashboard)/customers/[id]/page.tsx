"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, User, Mail, Phone, Calendar, Clock, Inbox, FileText, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

export default function CustomerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  const fetchCustomer = async () => {
    try {
      const res = await fetch(`/api/customers/${id}`);
      const json = await res.json();
      if (json.success) {
        setData(json.data);
        setNotes(json.data.customer.customerNotes || "");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) fetchCustomer();
  }, [id]);

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNotes(true);
    try {
      await fetch(`/api/customers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerNotes: notes }),
      });
      fetchCustomer();
    } finally {
      setSavingNotes(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#0066FF] mx-auto mb-2" />
        <span className="text-sm font-semibold text-gray-500">Loading customer profile...</span>
      </div>
    );
  }

  if (!data?.customer) {
    return (
      <div className="py-12 text-center bg-white rounded-2xl border border-gray-200">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
        <h3 className="text-lg font-bold text-[#0A192F]">Customer Not Found</h3>
        <button
          onClick={() => router.push("/customers")}
          className="mt-4 bg-[#0066FF] text-white px-4 py-2 rounded-xl text-xs font-semibold"
        >
          Back to Customer Directory
        </button>
      </div>
    );
  }

  const { customer, allEnquiries = [], activities = [] } = data;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <button
        onClick={() => router.push("/customers")}
        className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#0A192F] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Customer Directory</span>
      </button>

      {/* Customer Header Card */}
      <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#0066FF] font-extrabold text-2xl flex items-center justify-center border border-blue-100">
              {customer.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-2xl font-bold text-[#0A192F]">{customer.name}</h2>
              <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 mt-1">
                <span className="flex items-center gap-1 font-mono text-[#0A192F]">
                  <Mail className="w-3.5 h-3.5 text-gray-400" /> {customer.email}
                </span>
                {customer.phone && (
                  <span className="flex items-center gap-1 text-[#0A192F]">
                    <Phone className="w-3.5 h-3.5 text-gray-400" /> {customer.phone}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6 text-xs text-gray-500 border-t md:border-t-0 pt-3 md:pt-0">
            <div>
              <div className="font-bold text-xl text-[#0066FF]">{customer.totalEnquiries}</div>
              <div>Total Enquiries</div>
            </div>
            <div>
              <div className="font-semibold text-gray-800">
                {new Date(customer.firstEnquiryDate).toLocaleDateString()}
              </div>
              <div>First Contact</div>
            </div>
            <div>
              <div className="font-semibold text-gray-800">
                {new Date(customer.lastEnquiryDate).toLocaleDateString()}
              </div>
              <div>Latest Contact</div>
            </div>
          </div>
        </div>
      </div>

      {/* Grid: All Enquiries & Internal Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Enquiry History */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm lg:col-span-2">
          <h3 className="font-bold text-base text-[#0A192F] mb-4">Complete Enquiry History</h3>
          <div className="space-y-3">
            {allEnquiries.length > 0 ? (
              allEnquiries.map((enq: any) => (
                <div
                  key={enq._id}
                  className="p-4 rounded-xl border border-gray-200 hover:border-blue-300 transition-colors bg-gray-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <a
                        href={`/enquiries/${enq._id}`}
                        className="font-bold text-[#0066FF] text-sm hover:underline"
                      >
                        {enq.enquiryId}
                      </a>
                      <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-blue-100 text-blue-700">
                        {enq.status}
                      </span>
                    </div>
                    <div className="font-medium text-gray-800">{enq.serviceCategory}</div>
                    <p className="text-gray-500 mt-1 line-clamp-1">{enq.issueDescription}</p>
                  </div>

                  <div className="text-right sm:flex-shrink-0">
                    <span className="text-[11px] text-gray-400 block">
                      {new Date(enq.createdAt).toLocaleDateString()}
                    </span>
                    <a
                      href={`/enquiries/${enq._id}`}
                      className="mt-1 inline-block text-[#0066FF] font-semibold hover:underline"
                    >
                      View Details &rarr;
                    </a>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-gray-400 text-xs">No enquiries on record.</div>
            )}
          </div>
        </div>

        {/* Customer Notes Card */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm">
          <h3 className="font-bold text-base text-[#0A192F] mb-3">Customer Notes</h3>
          <p className="text-xs text-gray-400 mb-4">Permanent CRM notes on this client account</p>

          <form onSubmit={handleSaveNotes} className="space-y-3">
            <textarea
              rows={6}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Record recurring preferences, billing arrangements, device specs..."
              className="w-full p-3 text-xs border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#0066FF] focus:outline-none resize-none"
            />
            <button
              type="submit"
              disabled={savingNotes}
              className="w-full bg-[#0A192F] hover:bg-[#0066FF] text-white text-xs font-semibold py-2.5 rounded-xl transition-colors disabled:opacity-50"
            >
              {savingNotes ? "Saving..." : "Save Customer Notes"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
