"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/client";
import { CHECKOUT_THEMES, type CheckoutThemeId } from "@/lib/checkout-themes";
import {
  LayoutDashboard,
  ArrowLeftRight,
  KeyRound,
  Palette,
  QrCode,
  Smartphone,
  Mail,
  LogOut,
  ShieldCheck,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Download,
  Copy,
  Check,
  Loader2,
  Upload,
  ShieldAlert,
  Menu,
  X,
  Link2,
  Search,
} from "lucide-react";

type TabId =
  | "overview"
  | "transactions"
  | "links"
  | "developers"
  | "branding"
  | "upi"
  | "observers";

interface DashboardState {
  merchant: {
    id: string;
    user_id: string;
    email: string;
    business_name: string;
    brand_name: string;
    logo_url: string | null;
    primary_color: string;
    checkout_theme?: string;
    enabled_upi_apps?: Record<string, boolean>;
    support_email: string | null;
    support_phone: string | null;
    is_super_admin: boolean;
  };
  api_keys: Array<{
    id: string;
    name: string;
    mode: "live" | "test";
    public_key: string;
    secret_key_prefix: string;
    webhook_url: string | null;
    webhook_secret: string;
    is_active: boolean;
  }>;
  vpas: Array<{
    id: string;
    vpa: string;
    payee_name: string;
    is_primary: boolean;
  }>;
  devices: Array<{
    id: string;
    device_name: string;
    device_identifier: string;
    app_version: string | null;
    last_heartbeat_at: string | null;
  }>;
  emails: Array<{
    id: string;
    email_address: string;
    imap_host: string;
    last_synced_at: string | null;
    last_error: string | null;
  }>;
  orders: Array<{
    id: string;
    external_order_id: string | null;
    mode: string;
    payable_amount_paise: number;
    status: string;
    utr: string | null;
    vpa_used: string | null;
    verified_by: string | null;
    created_at: string;
  }>;
  observations: Array<{
    id: string;
    source: string;
    sender: string | null;
    raw_message: string;
    amount_paise: number | null;
    utr: string | null;
    matched_order_id: string | null;
    observed_at: string;
  }>;
  webhooks: Array<{
    id: string;
    order_id: string;
    event: string;
    http_status: number | null;
    delivered_at: string;
  }>;
}

export default function MerchantDashboardPage() {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [data, setData] = useState<DashboardState | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  // Forms state
  const [newKeyMode, setNewKeyMode] = useState<"live" | "test">("live");
  const [newKeyName, setNewKeyName] = useState("");
  const [revealedSecret, setRevealedSecret] = useState("");
  const [webhookDrafts, setWebhookDrafts] = useState<Record<string, string>>({});

  const [vpaInput, setVpaInput] = useState("");
  const [payeeInput, setPayeeInput] = useState("");

  const [brandForm, setBrandForm] = useState({
    business_name: "",
    brand_name: "",
    primary_color: "#2563eb",
    checkout_theme: "classic_blue",
    enabled_upi_apps: {
      gpay: true,
      paytm: true,
      fampay: true,
      bhim: true,
      phonepe: false,
      mobikwik: false,
    } as Record<string, boolean>,
    support_email: "",
    support_phone: "",
  });
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const [txDateFilter, setTxDateFilter] = useState<"all" | "today" | "7d" | "30d">("all");
  const [txSearch, setTxSearch] = useState("");
  const [linkForm, setLinkForm] = useState({
    customer_name: "",
    customer_phone: "",
    amount_inr: "",
    remarks: "",
  });
  const [generatedLink, setGeneratedLink] = useState("");
  const [creatingLink, setCreatingLink] = useState(false);

  const [emailForm, setEmailForm] = useState({
    email_address: "",
    app_password: "",
    imap_host: "imap.gmail.com",
  });
  const [syncingEmail, setSyncingEmail] = useState(false);

  const [deviceName, setDeviceName] = useState("My Primary Android");
  const [pairingQrDataUrl, setPairingQrDataUrl] = useState("");
  const [copiedText, setCopiedText] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const loadDashboard = useCallback(async () => {
    const res = await fetch("/api/dashboard");
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    if (res.ok) {
      const json: DashboardState = await res.json();
      setData(json);
      setBrandForm({
        business_name: json.merchant.business_name,
        brand_name: json.merchant.brand_name,
        primary_color: json.merchant.primary_color || "#2563eb",
        checkout_theme: json.merchant.checkout_theme || "classic_blue",
        enabled_upi_apps: json.merchant.enabled_upi_apps || {
          gpay: true,
          paytm: true,
          fampay: true,
          bhim: true,
          phonepe: false,
          mobikwik: false,
        },
        support_email: json.merchant.support_email || "",
        support_phone: json.merchant.support_phone || "",
      });
      const drafts: Record<string, string> = {};
      for (const k of json.api_keys) {
        drafts[k.id] = k.webhook_url || "";
      }
      setWebhookDrafts(drafts);
    }
    setLoading(false);
  }, [router]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlTab = params.get("tab") as TabId | null;
    if (urlTab) setTab(urlTab);
    if (params.get("gmail") === "connected") {
      showToast("Gmail connected in Read-Only mode!");
    } else if (params.get("gmail_error")) {
      showToast(params.get("gmail_error") || "Gmail connection failed.");
    }
    loadDashboard();
  }, [loadDashboard]);

  // Live Realtime updates for orders & observations
  useEffect(() => {
    if (!data?.merchant?.id) return;
    const supabase = createClient();
    const ch = supabase
      .channel(`merchant-${data.merchant.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "payment_orders",
          filter: `merchant_id=eq.${data.merchant.id}`,
        },
        () => loadDashboard()
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "bank_observations",
          filter: `merchant_id=eq.${data.merchant.id}`,
        },
        () => loadDashboard()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ch);
    };
  }, [data?.merchant?.id, loadDashboard]);

  // Silent 10s auto-sync in dashboard when open orders exist and email observer is connected
  useEffect(() => {
    const hasOpenOrders = data?.orders.some((o) =>
      ["ACTIVE", "PROCESSING", "MANUAL_REVIEW"].includes(o.status)
    );
    const hasEmails = (data?.emails.length || 0) > 0;
    if (!hasOpenOrders || !hasEmails) return;

    const timer = setInterval(async () => {
      const res = await fetch("/api/v1/observers/email-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync" }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.matched > 0) loadDashboard();
      }
    }, 10000);

    return () => clearInterval(timer);
  }, [data?.orders, data?.emails.length, loadDashboard]);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  function copyValue(val: string) {
    navigator.clipboard.writeText(val);
    setCopiedText(val);
    setTimeout(() => setCopiedText(""), 2000);
  }

  async function createApiKey(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_api_key",
        mode: newKeyMode,
        name: newKeyName || `${newKeyMode.toUpperCase()} Key`,
        webhook_url: null,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setRevealedSecret(json.secret_key_once);
      setNewKeyName("");
      showToast("API key generated! Copy your secret key now.");
      loadDashboard();
    } else {
      showToast(json.error || "Failed to create key");
    }
  }

  async function saveWebhook(keyId: string) {
    const res = await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_webhook",
        key_id: keyId,
        webhook_url: webhookDrafts[keyId] || "",
      }),
    });
    if (res.ok) {
      showToast("Webhook URL saved!");
      loadDashboard();
    }
  }

  async function saveBranding(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_branding", ...brandForm }),
    });
    if (res.ok) {
      showToast("Branding updated!");
      loadDashboard();
    }
  }

  async function uploadLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !data) return;
    setUploadingLogo(true);
    const supabase = createClient();
    const ext = file.name.split(".").pop() || "png";
    const path = `${data.merchant.user_id}/logo-${Date.now()}.${ext}`;

    const { error } = await supabase.storage
      .from("merchant-logos")
      .upload(path, file, { upsert: true });

    if (error) {
      showToast(`Upload failed: ${error.message}`);
      setUploadingLogo(false);
      return;
    }

    const { data: pub } = supabase.storage.from("merchant-logos").getPublicUrl(path);
    await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_branding", logo_url: pub.publicUrl }),
    });
    setUploadingLogo(false);
    showToast("Logo uploaded!");
    loadDashboard();
  }

  async function addVpa(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_vpa",
        vpa: vpaInput,
        payee_name: payeeInput || data?.merchant.brand_name,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setVpaInput("");
      setPayeeInput("");
      showToast("UPI ID saved!");
      loadDashboard();
    } else {
      showToast(json.error || "Failed to add UPI ID");
    }
  }

  async function deleteVpa(vpaId: string) {
    await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_vpa", vpa_id: vpaId }),
    });
    loadDashboard();
  }

  async function connectEmail(e: React.FormEvent) {
    e.preventDefault();
    setSyncingEmail(true);
    const res = await fetch("/api/v1/observers/email-sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "connect", ...emailForm }),
    });
    const json = await res.json();
    setSyncingEmail(false);
    if (res.ok) {
      setEmailForm({ ...emailForm, app_password: "" });
      showToast("Read-only bank email connected!");
      loadDashboard();
    } else {
      showToast(json.error || "Connection failed");
    }
  }

  async function syncEmailNow() {
    setSyncingEmail(true);
    const res = await fetch("/api/v1/observers/email-sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "sync" }),
    });
    const json = await res.json();
    setSyncingEmail(false);
    if (res.ok) {
      showToast(`Synced! Parsed ${json.parsed} credit alerts, matched ${json.matched} orders.`);
      loadDashboard();
    } else {
      showToast(json.error || "Sync failed");
    }
  }

  async function registerAndroidDevice(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "register_device", device_name: deviceName }),
    });
    const json = await res.json();
    if (res.ok && json.pairing_config) {
      const qr = await QRCode.toDataURL(JSON.stringify(json.pairing_config), {
        width: 240,
        margin: 1,
      });
      setPairingQrDataUrl(qr);
      showToast("Device registered! Scan the QR code in CDM Zone Observer APK.");
      loadDashboard();
    }
  }

  async function reviewOrder(orderId: string, decision: "approve" | "reject") {
    const res = await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "review_order", order_id: orderId, decision }),
    });
    if (res.ok) {
      showToast(`Order ${decision === "approve" ? "Verified" : "Rejected"}!`);
      loadDashboard();
    }
  }

  async function setPrimaryVpa(vpaId: string) {
    await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_primary_vpa", vpa_id: vpaId }),
    });
    showToast("Primary UPI ID updated!");
    loadDashboard();
  }

  async function deleteEmail(emailId: string) {
    await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_email", email_id: emailId }),
    });
    showToast("Email observer disconnected.");
    loadDashboard();
  }

  async function deleteDevice(deviceId: string) {
    await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_device", device_id: deviceId }),
    });
    showToast("Android device removed.");
    loadDashboard();
  }

  async function retryWebhook(orderId: string) {
    const res = await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "retry_webhook", order_id: orderId }),
    });
    const json = await res.json();
    if (json.skipped) {
      showToast("No webhook URL configured yet.");
    } else {
      showToast(`Webhook dispatched (HTTP ${json.httpStatus})`);
      loadDashboard();
    }
  }

  async function launchDashboardTestCheckout() {
    const res = await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create_test_order" }),
    });
    const json = await res.json();
    if (res.ok && json.order_id) {
      window.open(`/pay/${json.order_id}`, "_blank");
      loadDashboard();
    }
  }

  async function createPaymentLink(e: React.FormEvent) {
    e.preventDefault();
    setCreatingLink(true);
    const res = await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create_payment_link", ...linkForm }),
    });
    const json = await res.json();
    setCreatingLink(false);
    if (res.ok && json.payment_url) {
      setGeneratedLink(json.payment_url);
      setLinkForm({ customer_name: "", customer_phone: "", amount_inr: "", remarks: "" });
      showToast("Payment Link created!");
      loadDashboard();
    } else {
      showToast(json.error || "Failed to create Payment Link");
    }
  }

  function exportTransactionsCsv(rows: DashboardState["orders"]) {
    const header = ["Order ID", "Amount INR", "Mode", "Status", "UTR", "Verified By", "Created At"];
    const lines = rows.map((o) => [
      o.id,
      (o.payable_amount_paise / 100).toFixed(2),
      o.mode,
      o.status,
      o.utr || "",
      o.verified_by || "",
      o.created_at,
    ]);
    const csv = [header, ...lines].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cdmzone-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  const verifiedTotalPaise = data.orders
    .filter((o) => o.status === "VERIFIED" && o.mode === "live")
    .reduce((acc, o) => acc + o.payable_amount_paise, 0);
  const manualReviewCount = data.orders.filter((o) => o.status === "MANUAL_REVIEW").length;

  const navItems: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "transactions", label: "Transactions", icon: ArrowLeftRight },
    { id: "links", label: "Payment Links", icon: Link2 },
    { id: "developers", label: "API Keys & SDKs", icon: KeyRound },
    { id: "branding", label: "Checkout Studio", icon: Palette },
    { id: "upi", label: "UPI IDs (VPAs)", icon: QrCode },
    { id: "observers", label: "Email & Android APK", icon: Smartphone },
  ];

  const filteredOrders = data.orders.filter((o) => {
    const q = txSearch.trim().toLowerCase();
    if (q) {
      const hit =
        o.id.toLowerCase().includes(q) ||
        (o.utr || "").toLowerCase().includes(q) ||
        o.status.toLowerCase().includes(q);
      if (!hit) return false;
    }
    if (txDateFilter === "all") return true;
    const createdMs = new Date(o.created_at).getTime();
    const now = Date.now();
    if (txDateFilter === "today") {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      return createdMs >= start.getTime();
    }
    if (txDateFilter === "7d") return now - createdMs <= 7 * 86400000;
    if (txDateFilter === "30d") return now - createdMs <= 30 * 86400000;
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row overflow-x-hidden">
      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 bg-slate-950 text-white px-4 h-14 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={data.merchant.logo_url || "/cdmzone-logo.png"}
            alt={data.merchant.brand_name}
            className="w-8 h-8 rounded-lg bg-white object-contain p-0.5 shrink-0"
          />
          <span className="font-bold text-sm truncate">{data.merchant.brand_name}</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label="Toggle menu"
          className="p-2 rounded-lg bg-white/10 text-white"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-xs"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-72 h-full bg-slate-950 text-white flex flex-col p-4 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="font-bold text-sm">{data.merchant.brand_name}</span>
              <button onClick={() => setMobileMenuOpen(false)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                    tab === item.id ? "bg-blue-600 text-white" : "text-slate-300"
                  }`}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              ))}
              {data.merchant.is_super_admin && (
                <Link
                  href="/admin"
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-amber-300"
                >
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>Super Admin Panel</span>
                </Link>
              )}
              <Link
                href="/docs"
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300"
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>API Documentation</span>
              </Link>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2 text-xs text-slate-400 px-3 py-2.5 border-t border-white/10"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 bg-slate-950 text-white flex-col shrink-0">
        <div className="p-5 border-b border-white/10 flex items-center gap-3">
          <img
            src={data.merchant.logo_url || "/cdmzone-logo.png"}
            alt={data.merchant.brand_name}
            className="w-9 h-9 rounded-xl bg-white object-contain p-0.5 shrink-0"
          />
          <div className="min-w-0">
            <div className="font-bold text-sm truncate">{data.merchant.brand_name}</div>
            <div className="text-[11px] text-slate-400">pg.cdmzone.in</div>
          </div>
        </div>

        <nav className="p-3 space-y-1 flex-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                tab === item.id
                  ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          ))}

          {data.merchant.is_super_admin && (
            <Link
              href="/admin"
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-amber-300 hover:bg-amber-500/10 mt-4"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Super Admin Panel</span>
            </Link>
          )}
          <Link
            href="/docs"
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <KeyRound className="w-4 h-4 shrink-0" />
            <span>API Documentation</span>
          </Link>
        </nav>

        <div className="p-4 border-t border-white/10">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 text-xs text-slate-400 hover:text-white px-3 py-2 rounded-lg hover:bg-white/10 transition"
          >
            <LogOut className="w-4 h-4" /> Sign Out ({data.merchant.email})
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 md:p-8 pb-24 md:pb-8 max-w-6xl">
        {toast && (
          <div className="mb-4 p-3 rounded-xl bg-slate-900 text-white text-sm font-medium shadow-lg">
            {toast}
          </div>
        )}

        {/* OVERVIEW TAB */}
        {tab === "overview" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Merchant Overview</h1>
                <p className="text-sm text-slate-500">
                  Real-time tracking of your UPI collections, observers, and API keys.
                </p>
              </div>
              <button
                onClick={launchDashboardTestCheckout}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
              >
                Test My Checkout (₹10)
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs font-medium text-slate-500 uppercase">
                  Verified Live Volume
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  ₹{(verifiedTotalPaise / 100).toFixed(2)}
                </div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs font-medium text-slate-500 uppercase">
                  Pending UTR Review
                </div>
                <div className="text-2xl font-bold text-amber-600 mt-1">
                  {manualReviewCount}
                </div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs font-medium text-slate-500 uppercase">
                  Active UPI VPAs
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {data.vpas.length}
                </div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs font-medium text-slate-500 uppercase">
                  Connected Observers
                </div>
                <div className="text-2xl font-bold text-emerald-600 mt-1">
                  {data.devices.length + data.emails.length}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="font-bold text-slate-900 mb-3">Quick Setup Checklist</h2>
              <div className="grid md:grid-cols-3 gap-3 text-sm">
                <button
                  onClick={() => setTab("upi")}
                  className="p-4 rounded-xl border border-slate-200 hover:border-blue-500 text-left"
                >
                  <div className="font-semibold text-slate-900">1. Add Personal/Biz UPI ID</div>
                  <div className="text-xs text-slate-500 mt-1">
                    {data.vpas.length > 0 ? `${data.vpas[0].vpa} active` : "No VPA added yet"}
                  </div>
                </button>
                <button
                  onClick={() => setTab("observers")}
                  className="p-4 rounded-xl border border-slate-200 hover:border-blue-500 text-left"
                >
                  <div className="font-semibold text-slate-900">2. Connect Email / Android APK</div>
                  <div className="text-xs text-slate-500 mt-1">
                    Auto-verify incoming bank credits in read-only mode
                  </div>
                </button>
                <button
                  onClick={() => setTab("developers")}
                  className="p-4 rounded-xl border border-slate-200 hover:border-blue-500 text-left"
                >
                  <div className="font-semibold text-slate-900">3. Copy API Key &amp; SDK</div>
                  <div className="text-xs text-slate-500 mt-1">
                    Embed checkout.js on websites or REST API in mobile apps
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TRANSACTIONS TAB */}
        {tab === "transactions" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Live Transactions</h1>
                <p className="text-sm text-slate-500">
                  Filter orders, export CSV ledgers, verify UTRs, and inspect webhooks.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => exportTransactionsCsv(filteredOrders)}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-blue-600" /> Export CSV
                </button>
                <button
                  onClick={loadDashboard}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
              </div>
            </div>

            {/* Filters & Search */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "today", label: "Today" },
                    { id: "7d", label: "Last 7 Days" },
                    { id: "30d", label: "Last 30 Days" },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setTxDateFilter(p.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      txDateFilter === p.id
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={txSearch}
                  onChange={(e) => setTxSearch(e.target.value)}
                  placeholder="Search Order ID, UTR, Status..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden space-y-3">
              {filteredOrders.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-400">
                  No matching transactions found.
                </div>
              ) : (
                filteredOrders.map((o) => (
                  <div key={o.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-base text-slate-900">
                        ₹{(o.payable_amount_paise / 100).toFixed(2)}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          o.status === "VERIFIED"
                            ? "bg-emerald-100 text-emerald-700"
                            : o.status === "MANUAL_REVIEW"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {o.status}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-slate-500 break-all">{o.id}</div>
                    <div className="text-xs text-slate-600 flex justify-between">
                      <span>Mode: {o.mode.toUpperCase()}</span>
                      <span>UTR: {o.utr || "—"}</span>
                    </div>
                    {["MANUAL_REVIEW", "ACTIVE", "PROCESSING"].includes(o.status) && (
                      <div className="flex gap-2 pt-1">
                        <button
                          onClick={() => reviewOrder(o.id, "approve")}
                          className="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => reviewOrder(o.id, "reject")}
                          className="flex-1 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="hidden md:block bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">UTR / Verified By</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        No matching transactions found.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3 font-mono text-xs">{o.id}</td>
                        <td className="px-4 py-3 font-semibold">
                          ₹{(o.payable_amount_paise / 100).toFixed(2)}
                        </td>
                        <td className="px-4 py-3 uppercase text-xs">{o.mode}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                              o.status === "VERIFIED"
                                ? "bg-emerald-100 text-emerald-700"
                                : o.status === "MANUAL_REVIEW"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {o.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {o.utr || "—"} {o.verified_by ? `(${o.verified_by})` : ""}
                        </td>
                        <td className="px-4 py-3 text-right space-x-2">
                          {["MANUAL_REVIEW", "ACTIVE", "PROCESSING"].includes(o.status) && (
                            <>
                              <button
                                onClick={() => reviewOrder(o.id, "approve")}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
                              >
                                <CheckCircle2 className="w-3 h-3" /> Approve
                              </button>
                              <button
                                onClick={() => reviewOrder(o.id, "reject")}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 text-white text-xs font-semibold"
                              >
                                <XCircle className="w-3 h-3" /> Reject
                              </button>
                            </>
                          )}
                          {["VERIFIED", "MANUAL_REVIEW", "FAILED"].includes(o.status) && (
                            <button
                              onClick={() => retryWebhook(o.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
                            >
                              Retry Webhook
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Webhook Delivery Logs */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">
                Recent Webhook Deliveries
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {data.webhooks.length === 0 ? (
                  <div className="p-5 text-center text-slate-400">
                    No webhook deliveries logged yet.
                  </div>
                ) : (
                  data.webhooks.map((w) => (
                    <div key={w.id} className="p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900">{w.event}</span>
                        <span className="ml-2 font-mono text-slate-500">{w.order_id}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded font-semibold shrink-0 ${
                          w.http_status && w.http_status >= 200 && w.http_status < 300
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        HTTP {w.http_status || 0}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* PAYMENT LINKS TAB */}
        {tab === "links" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">No-Code Payment Links</h1>
              <p className="text-sm text-slate-500">
                Generate instant UPI payment links to share on WhatsApp, Instagram, or SMS without
                writing any code.
              </p>
            </div>

            <form
              onSubmit={createPaymentLink}
              className="bg-white p-6 rounded-xl border border-slate-200 grid sm:grid-cols-2 gap-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Amount (INR ₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={linkForm.amount_inr}
                  onChange={(e) => setLinkForm({ ...linkForm, amount_inr: e.target.value })}
                  placeholder="499"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Purpose / Remarks
                </label>
                <input
                  type="text"
                  value={linkForm.remarks}
                  onChange={(e) => setLinkForm({ ...linkForm, remarks: e.target.value })}
                  placeholder="e.g. Course Fee / Order #102"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Customer Name (Optional)
                </label>
                <input
                  type="text"
                  value={linkForm.customer_name}
                  onChange={(e) => setLinkForm({ ...linkForm, customer_name: e.target.value })}
                  placeholder="Rahul"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Customer Mobile (Optional)
                </label>
                <input
                  type="tel"
                  value={linkForm.customer_phone}
                  onChange={(e) => setLinkForm({ ...linkForm, customer_phone: e.target.value })}
                  placeholder="9876543210"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={creatingLink}
                  className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-60"
                >
                  <Link2 className="w-4 h-4" />
                  {creatingLink ? "Generating..." : "Create Shareable Payment Link"}
                </button>
              </div>
            </form>

            {generatedLink && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                <div className="text-xs font-bold text-emerald-900">
                  Payment Link Ready! Share with your customer:
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="flex-1 min-w-0 bg-white px-3 py-2 rounded-lg border border-emerald-200 text-xs font-mono truncate">
                    {generatedLink}
                  </code>
                  <button
                    onClick={() => copyValue(generatedLink)}
                    className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Please complete your UPI payment here: ${generatedLink}`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                  >
                    Share on WhatsApp
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {/* DEVELOPERS (API KEYS & SDKs) TAB */}
        {tab === "developers" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">API Keys &amp; Webhooks</h1>
              <p className="text-sm text-slate-500">
                Generate keys and integrate CDM Zone PG into your websites and mobile apps.
              </p>
            </div>

            {revealedSecret && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                <div className="text-sm font-bold text-amber-900">
                  Save your Secret Key now (it will not be shown again):
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 bg-white px-3 py-2 rounded border border-amber-200 text-xs font-mono">
                    {revealedSecret}
                  </code>
                  <button
                    onClick={() => copyValue(revealedSecret)}
                    className="px-3 py-2 rounded bg-amber-600 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    {copiedText === revealedSecret ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    Copy
                  </button>
                </div>
              </div>
            )}

            <form
              onSubmit={createApiKey}
              className="bg-white p-5 rounded-xl border border-slate-200 flex flex-wrap gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mode</label>
                <select
                  value={newKeyMode}
                  onChange={(e) => setNewKeyMode(e.target.value as "live" | "test")}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  <option value="live">Live Mode</option>
                  <option value="test">Test Mode</option>
                </select>
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Key Label</label>
                <input
                  type="text"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="e.g. Main Website Production"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Generate Key
              </button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
              {data.api_keys.map((k) => (
                <div key={k.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{k.name}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                          k.mode === "live"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {k.mode}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 font-mono mt-1">
                      Public: {k.public_key} • Secret: {k.secret_key_prefix}
                    </div>
                    <div className="text-xs text-slate-400 font-mono mt-0.5">
                      Webhook Secret: {k.webhook_secret}
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                    <input
                      type="url"
                      value={webhookDrafts[k.id] ?? ""}
                      onChange={(e) =>
                        setWebhookDrafts({ ...webhookDrafts, [k.id]: e.target.value })
                      }
                      placeholder="https://yoursite.com/api/webhook"
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs w-full sm:w-64"
                    />
                    <button
                      onClick={() => saveWebhook(k.id)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold shrink-0"
                    >
                      Save Webhook
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* SDK Integration Snippets */}
            <div className="bg-slate-950 text-slate-100 rounded-xl p-5 space-y-4">
              <h2 className="font-bold text-base">Website &amp; Mobile App Integration</h2>
              <div>
                <div className="text-xs text-slate-400 mb-1">
                  1. Create Order (Backend / Server — Node.js, PHP, Python, etc.):
                </div>
                <pre className="bg-slate-900 p-3 rounded-lg text-xs overflow-x-auto font-mono text-cyan-300">
{`POST https://pg.cdmzone.in/api/v1/orders
Authorization: Bearer YOUR_SECRET_KEY
Content-Type: application/json

{ "amount_paise": 49900, "description": "Pro Plan", "external_order_id": "INV-101" }`}
                </pre>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-1">
                  2. Website Checkout (Drop-in Razorpay-style Modal):
                </div>
                <pre className="bg-slate-900 p-3 rounded-lg text-xs overflow-x-auto font-mono text-emerald-300">
{`<script src="https://pg.cdmzone.in/v1/checkout.js"></script>
<script>
  CDMZonePay.open({
    order_id: "ord_xxx",
    handler: function (res) { console.log("Verified!", res); }
  });
</script>`}
                </pre>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-1">
                  3. Mobile Apps (Android / iOS / React Native / Flutter):
                </div>
                <p className="text-xs text-slate-300">
                  Open <code>upi_intent_url</code> directly in UPI apps or open{" "}
                  <code>checkout_url</code> inside a WebView / Custom Tab.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* BRANDING TAB */}
        {tab === "branding" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">White-Label Branding</h1>
              <p className="text-sm text-slate-500">
                Upload your logo and customize how your Razorpay-style checkout looks to buyers.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <form
                onSubmit={saveBranding}
                className="bg-white p-6 rounded-xl border border-slate-200 space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-2">
                    Merchant Logo
                  </label>
                  <div className="flex items-center gap-4">
                    {data.merchant.logo_url ? (
                      <img
                        src={data.merchant.logo_url}
                        alt="Logo"
                        className="w-14 h-14 rounded-xl border border-slate-200 object-contain p-1"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-slate-100 flex items-center justify-center font-bold text-slate-500">
                        LOGO
                      </div>
                    )}
                    <label className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold cursor-pointer flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingLogo ? "Uploading..." : "Upload Logo"}
                      <input type="file" accept="image/*" onChange={uploadLogo} className="hidden" />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Checkout Brand Name
                  </label>
                  <input
                    type="text"
                    value={brandForm.brand_name}
                    onChange={(e) => setBrandForm({ ...brandForm, brand_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-2">
                    Checkout Theme (Customer View)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {Object.values(CHECKOUT_THEMES).map((t) => (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() => setBrandForm({ ...brandForm, checkout_theme: t.id })}
                        className={`p-2.5 rounded-xl border text-left transition ${
                          brandForm.checkout_theme === t.id
                            ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="font-semibold text-xs text-slate-900">{t.name}</div>
                        <div className="text-[11px] text-slate-500 line-clamp-1">{t.description}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-2">
                    Visible UPI App Buttons (Share QR)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { id: "gpay", label: "Google Pay", icon: "/icons/gpay.png" },
                      { id: "paytm", label: "Paytm", icon: "/icons/paytm.png" },
                      { id: "fampay", label: "FamPay", icon: "/icons/fampay.svg" },
                      { id: "bhim", label: "BHIM", icon: "/icons/bhim.png" },
                      { id: "phonepe", label: "PhonePe", icon: "/icons/phonepe.png" },
                      { id: "mobikwik", label: "MobiKwik", icon: "/icons/mobikwik.svg" },
                    ].map((app) => {
                      const active = Boolean(brandForm.enabled_upi_apps?.[app.id]);
                      return (
                        <button
                          key={app.id}
                          type="button"
                          onClick={() =>
                            setBrandForm({
                              ...brandForm,
                              enabled_upi_apps: {
                                ...brandForm.enabled_upi_apps,
                                [app.id]: !active,
                              },
                            })
                          }
                          className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between transition ${
                            active
                              ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                              : "border-slate-200 bg-slate-50 text-slate-500"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <img src={app.icon} alt={app.label} className="w-4 h-4 object-contain rounded" />
                            {app.label}
                          </span>
                          <span>{active ? "ON" : "OFF"}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Primary Theme Color (Classic Blue)
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={brandForm.primary_color}
                      onChange={(e) =>
                        setBrandForm({ ...brandForm, primary_color: e.target.value })
                      }
                      className="w-10 h-10 rounded cursor-pointer border-0"
                    />
                    <input
                      type="text"
                      value={brandForm.primary_color}
                      onChange={(e) =>
                        setBrandForm({ ...brandForm, primary_color: e.target.value })
                      }
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono w-32"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold"
                >
                  Save Branding Settings
                </button>
              </form>

              {/* Live Preview */}
              {(() => {
                const previewTheme =
                  CHECKOUT_THEMES[brandForm.checkout_theme as CheckoutThemeId] ||
                  CHECKOUT_THEMES.classic_blue;
                return (
                  <div className="bg-slate-200/70 p-6 rounded-xl flex items-center justify-center">
                    <div
                      className={`w-full max-w-xs ${previewTheme.containerClass} rounded-2xl shadow-xl overflow-hidden border border-slate-200`}
                    >
                      <div
                        className={`p-4 flex items-center gap-3 ${previewTheme.headerClass}`}
                        style={
                          previewTheme.usePrimaryColor
                            ? { backgroundColor: brandForm.primary_color }
                            : undefined
                        }
                      >
                        {data.merchant.logo_url ? (
                          <img
                            src={data.merchant.logo_url}
                            alt="Preview"
                            className="w-10 h-10 rounded-lg bg-white object-contain p-1"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center font-bold">
                            {brandForm.brand_name.slice(0, 2).toUpperCase() || "CZ"}
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-sm">
                            {brandForm.brand_name || "Your Brand"}
                          </div>
                          <div className="text-xs opacity-80">₹499.00 • {previewTheme.name}</div>
                        </div>
                      </div>
                      <div className="p-5 text-center text-xs text-slate-500">
                        Live Customer View Preview
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* UPI VPAs TAB */}
        {tab === "upi" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Personal &amp; Business UPI IDs</h1>
              <p className="text-sm text-slate-500">
                Payments settle directly to these UPI IDs via P2P UPI rails with 0% gateway fees.
              </p>
            </div>

            <form
              onSubmit={addVpa}
              className="bg-white p-5 rounded-xl border border-slate-200 flex flex-wrap gap-3 items-end"
            >
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  UPI ID (VPA)
                </label>
                <input
                  type="text"
                  required
                  value={vpaInput}
                  onChange={(e) => setVpaInput(e.target.value)}
                  placeholder="yourname@okicici"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Account Holder / Payee Name
                </label>
                <input
                  type="text"
                  value={payeeInput}
                  onChange={(e) => setPayeeInput(e.target.value)}
                  placeholder={data.merchant.brand_name}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Save UPI ID
              </button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
              {data.vpas.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-400">
                  No UPI IDs added yet. Add your UPI ID above to start accepting live payments.
                </div>
              ) : (
                data.vpas.map((v) => (
                  <div key={v.id} className="p-4 flex items-center justify-between">
                    <div>
                      <div className="font-mono font-semibold text-sm text-slate-900">
                        {v.vpa}{" "}
                        {v.is_primary && (
                          <span className="ml-2 text-[10px] font-sans bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                            Primary
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">Payee: {v.payee_name}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      {!v.is_primary && (
                        <button
                          onClick={() => setPrimaryVpa(v.id)}
                          className="text-xs font-semibold text-blue-600 hover:underline px-2 py-1"
                        >
                          Set Primary
                        </button>
                      )}
                      <button
                        onClick={() => deleteVpa(v.id)}
                        className="p-2 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* OBSERVERS (READ-ONLY EMAIL & NATIVE ANDROID APK) TAB */}
        {tab === "observers" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Read-Only Bank Observers (Email &amp; Android APK)
              </h1>
              <p className="text-sm text-slate-500">
                Automatically detect incoming UPI credits using read-only bank email sync or our
                native Android Notification/SMS reader APK.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Native Android Observer APK Card */}
              <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-bold text-slate-900">Native Android Observer APK</h2>
                      <p className="text-xs text-slate-500">
                        True Kotlin read-only SMS &amp; Notification listener
                      </p>
                    </div>
                  </div>
                  <a
                    href="https://nqdflwxpsiuwutpalklt.supabase.co/storage/v1/object/public/apk-releases/cdmzone-observer.apk?download=cdmzone-observer.apk"
                    download="cdmzone-observer.apk"
                    className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Download APK
                  </a>
                </div>

                <form onSubmit={registerAndroidDevice} className="flex gap-2">
                  <input
                    type="text"
                    value={deviceName}
                    onChange={(e) => setDeviceName(e.target.value)}
                    placeholder="Phone Name (e.g. Pixel 8)"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                  >
                    Generate Pairing QR
                  </button>
                </form>

                {pairingQrDataUrl && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-center space-y-2">
                    <p className="text-xs font-semibold text-slate-700">
                      Scan this QR inside the CDM Zone Observer Android App:
                    </p>
                    <img
                      src={pairingQrDataUrl}
                      alt="Pairing QR"
                      className="mx-auto rounded-lg border border-slate-200 bg-white p-2"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  {data.devices.map((d) => (
                    <div
                      key={d.id}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{d.device_name}</div>
                        <div className="text-slate-500">
                          Last heartbeat:{" "}
                          {d.last_heartbeat_at
                            ? new Date(d.last_heartbeat_at).toLocaleString()
                            : "Waiting for first ping"}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-semibold">
                          Paired
                        </span>
                        <button
                          onClick={() => deleteDevice(d.id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          title="Remove device"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Read-Only Bank Email Card */}
              <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                      <Mail className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-bold text-slate-900">Read-Only Bank Email Sync</h2>
                      <p className="text-xs text-slate-500">
                        Gmail / IMAP read-only inbox credit alert parser
                      </p>
                    </div>
                  </div>
                  {data.emails.length > 0 && (
                    <button
                      onClick={syncEmailNow}
                      disabled={syncingEmail}
                      className="px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncingEmail ? "animate-spin" : ""}`} />
                      Sync Now
                    </button>
                  )}
                </div>

                <a
                  href="/api/v1/observers/gmail/connect"
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold flex items-center justify-center gap-2.5 shadow-sm transition"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  Continue with Google (Gmail Read-Only)
                </a>

                <div className="relative flex py-1 items-center">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="shrink mx-3 text-[11px] font-semibold text-slate-400 uppercase">
                    Or Custom Domain / IMAP Email
                  </span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>

                <form onSubmit={connectEmail} className="space-y-3">
                  <input
                    type="email"
                    required
                    value={emailForm.email_address}
                    onChange={(e) =>
                      setEmailForm({ ...emailForm, email_address: e.target.value })
                    }
                    placeholder="alerts@gmail.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <input
                    type="password"
                    required
                    value={emailForm.app_password}
                    onChange={(e) =>
                      setEmailForm({ ...emailForm, app_password: e.target.value })
                    }
                    placeholder="Gmail 16-char App Password (Read-Only)"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <input
                    type="text"
                    value={emailForm.imap_host}
                    onChange={(e) => setEmailForm({ ...emailForm, imap_host: e.target.value })}
                    placeholder="imap.gmail.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={syncingEmail}
                    className="w-full py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                  >
                    {syncingEmail ? "Connecting..." : "Connect Email (Read-Only)"}
                  </button>
                </form>

                {data.emails.map((em) => (
                  <div
                    key={em.id}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{em.email_address}</div>
                      <div className="text-slate-500">
                        Last synced:{" "}
                        {em.last_synced_at
                          ? new Date(em.last_synced_at).toLocaleString()
                          : "Never"}
                      </div>
                      {em.last_error && (
                        <div className="text-rose-600 mt-1">{em.last_error}</div>
                      )}
                    </div>
                    <button
                      onClick={() => deleteEmail(em.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 shrink-0"
                      title="Disconnect email"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Observations Feed */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">
                Recent Parsed Bank Alerts
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {data.observations.length === 0 ? (
                  <div className="p-5 text-center text-slate-400">
                    No bank alerts received yet.
                  </div>
                ) : (
                  data.observations.map((obs) => (
                    <div key={obs.id} className="p-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <span className="font-semibold uppercase text-blue-600 mr-2">
                          {obs.source}
                        </span>
                        <span className="text-slate-700 truncate">{obs.raw_message}</span>
                      </div>
                      <div className="shrink-0 font-semibold">
                        {obs.amount_paise ? `₹${(obs.amount_paise / 100).toFixed(2)}` : "—"}
                        {obs.matched_order_id && (
                          <span className="ml-2 text-emerald-600">
                            → {obs.matched_order_id}
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Sticky Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-5 h-16 px-1">
        {[
          { id: "overview" as TabId, label: "Home", icon: LayoutDashboard },
          { id: "transactions" as TabId, label: "Txns", icon: ArrowLeftRight },
          { id: "developers" as TabId, label: "Keys", icon: KeyRound },
          { id: "upi" as TabId, label: "UPI", icon: QrCode },
          { id: "observers" as TabId, label: "Sync", icon: Smartphone },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              tab === item.id ? "text-blue-600" : "text-slate-500"
            }`}
          >
            <item.icon className="w-5 h-5" />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
