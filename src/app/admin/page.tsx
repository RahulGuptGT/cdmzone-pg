"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeft, Users, IndianRupee, Activity, Loader2 } from "lucide-react";

interface AdminData {
  merchants: Array<{
    id: string;
    email: string;
    business_name: string;
    brand_name: string;
    status: string;
    is_super_admin: boolean;
    created_at: string;
  }>;
  orders: Array<{
    id: string;
    payable_amount_paise: number;
    status: string;
    mode: string;
    created_at: string;
    merchants?: { brand_name: string; email: string };
  }>;
  devices: Array<{
    id: string;
    merchant_id: string;
    device_name: string;
    last_heartbeat_at: string | null;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadAdmin() {
    const res = await fetch("/api/admin");
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.error || "Access Denied");
      setLoading(false);
      return;
    }
    setData(await res.json());
    setLoading(false);
  }

  useEffect(() => {
    loadAdmin();
  }, []);

  async function toggleStatus(merchantId: string, current: string) {
    const next = current === "active" ? "suspended" : "active";
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggle_merchant_status",
        target_merchant_id: merchantId,
        status: next,
      }),
    });
    loadAdmin();
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full text-center border border-slate-200">
          <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-slate-900">Super Admin Access Required</h1>
          <p className="text-sm text-slate-500 mt-1 mb-5">{error}</p>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Merchant Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const verifiedVolume = data.orders
    .filter((o) => o.status === "VERIFIED" && o.mode === "live")
    .reduce((acc, o) => acc + o.payable_amount_paise, 0);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-slate-950 text-white px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src="/cdmzone-logo.png"
            alt="CDM Zone"
            className="w-8 h-8 rounded-lg bg-white object-contain p-0.5"
          />
          <span className="font-bold text-base sm:text-lg">CDM Zone Admin</span>
          <span className="hidden sm:inline text-xs px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
            Platform Control
          </span>
        </div>
        <Link
          href="/dashboard"
          className="text-sm text-slate-300 hover:text-white flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Merchant View
        </Link>
      </header>

      <main className="max-w-6xl mx-auto p-6 space-y-6">
        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between text-slate-500 text-sm">
              <span>Total Merchants</span>
              <Users className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-2xl font-bold mt-2">{data.merchants.length}</div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between text-slate-500 text-sm">
              <span>Verified Live Volume</span>
              <IndianRupee className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold mt-2">
              ₹{(verifiedVolume / 100).toFixed(2)}
            </div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between text-slate-500 text-sm">
              <span>Paired Android Observers</span>
              <Activity className="w-4 h-4 text-purple-600" />
            </div>
            <div className="text-2xl font-bold mt-2">{data.devices.length}</div>
          </div>
        </div>

        {/* Merchants Table (Desktop) + Cards (Mobile) */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 font-bold text-slate-900">
            Registered Merchants
          </div>
          <div className="md:hidden divide-y divide-slate-100">
            {data.merchants.map((m) => (
              <div key={m.id} className="p-4 space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{m.brand_name}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                      m.status === "active"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {m.status}
                  </span>
                </div>
                <div className="text-xs text-slate-500">{m.email}</div>
                {!m.is_super_admin && (
                  <button
                    onClick={() => toggleStatus(m.id, m.status)}
                    className="text-xs font-semibold px-3 py-1 rounded border border-slate-300"
                  >
                    {m.status === "active" ? "Suspend" : "Activate"}
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-5 py-3">Brand / Business</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Joined</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.merchants.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3 font-semibold text-slate-900">
                      {m.brand_name}{" "}
                      {m.is_super_admin && (
                        <span className="ml-1 text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                          ADMIN
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-slate-600">{m.email}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          m.status === "active"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {m.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-500">
                      {new Date(m.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {!m.is_super_admin && (
                        <button
                          onClick={() => toggleStatus(m.id, m.status)}
                          className="text-xs font-semibold px-3 py-1 rounded border border-slate-300 hover:bg-slate-100"
                        >
                          {m.status === "active" ? "Suspend" : "Activate"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
