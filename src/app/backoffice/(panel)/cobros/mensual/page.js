"use client";

import { useState, useEffect, useCallback } from "react";
import superadminApi from "@/lib/superadminApi";
import { toast } from "sonner";

const PLAN_LABEL = {
  trial: "Trial", basic: "Básico", professional: "Profesional", enterprise: "Empresarial",
};
const PLAN_COLOR = {
  trial: "#f59e0b", basic: "#3b82f6", professional: "#8b5cf6", enterprise: "#06b6d4",
};

function formatPeriod(year, month) {
  return `${year}-${String(month).padStart(2, "0")}`;
}
function parsePeriod(str) {
  const [y, m] = str.split("-").map(Number);
  return { year: y, month: m };
}
function monthName(month, year) {
  return new Date(year, month - 1, 1).toLocaleDateString("es-GT", { month: "long", year: "numeric" });
}
// Monto con el símbolo de la moneda de cobro del cliente.
function fmt(v, currency = "GTQ") {
  return `${currency === "USD" ? "US$" : "Q"}${Number(v ?? 0).toFixed(2)}`;
}
function orgPrice(org) {
  return org.billing_price ?? org.price_gtq;
}

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-GT", { day: "numeric", month: "short" });
}

// ─── Summary card ─────────────────────────────────────────────────────────────
function SummaryCard({ label, value, sub, color }) {
  return (
    <div className="rounded-xl p-5 flex flex-col gap-1"
      style={{ backgroundColor: "var(--card)", border: "1px solid var(--border)" }}>
      <p className="text-xs font-medium uppercase tracking-widest" style={{ color: "var(--muted-foreground)" }}>{label}</p>
      <p className="text-2xl font-bold" style={{ color: color || "var(--foreground)" }}>{value}</p>
      {sub && <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>{sub}</p>}
    </div>
  );
}

// ─── Commission panel ─────────────────────────────────────────────────────────
function CommissionPanel({ summary, period }) {
  const { commissions = [], total_commissions = 0 } = summary || {};
  const { month, year } = parsePeriod(period);

  if (!commissions.length && total_commissions === 0) return null;

  return (
    <div className="rounded-xl p-5" style={{ backgroundColor: "var(--background)", border: "1px solid #22c55e33" }}>
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: "var(--bo-success)" }}>
            Comisiones generadas — {monthName(month, year)}
          </p>
          <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>
            Basado en los pagos registrados hasta ahora en este período.
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>Total a pagar</p>
          <p className="text-2xl font-bold" style={{ color: "var(--bo-success)" }}>
            Q{Number(total_commissions).toFixed(2)}
          </p>
        </div>
      </div>

      {commissions.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-3">
          {commissions.map((c) => (
            <div key={c.id} className="rounded-lg px-4 py-3"
              style={{ backgroundColor: "var(--card)", border: "1px solid var(--border)" }}>
              <p className="text-xs font-semibold" style={{ color: "var(--foreground)" }}>{c.name}</p>
              <p className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>
                {c.orgs_count} {c.orgs_count === 1 ? "pago registrado" : "pagos registrados"}
              </p>
              <p className="text-sm font-bold mt-1" style={{ color: "var(--bo-success)" }}>
                Q{Number(c.commission_amount).toFixed(2)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Payment modal ────────────────────────────────────────────────────────────
function PaymentModal({ org, planPrice, period, onClose, onSaved }) {
  const currency = org.billing_currency || "GTQ";
  const [amount,  setAmount]  = useState(String(planPrice || ""));
  const [notes,   setNotes]   = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await superadminApi.post("/api/superadmin/billing", {
        organization_id: org.id,
        period,
        amount_paid: parseFloat(amount),
        currency,
        notes: notes.trim() || undefined,
      });
      onSaved(res.data);
      toast.success(`Pago de ${fmt(parseFloat(amount), currency)} registrado para ${org.name}`);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.errors?.[0] || "Error al registrar el pago");
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = { backgroundColor: "var(--background)", border: "1px solid var(--border)", color: "var(--foreground)" };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ backgroundColor: "rgba(0,0,0,0.6)" }} onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl p-6 space-y-4"
        style={{ backgroundColor: "var(--card)", border: "1px solid var(--border)" }}
        onClick={(e) => e.stopPropagation()}>
        <div>
          <p className="text-base font-semibold" style={{ color: "var(--foreground)" }}>Registrar pago</p>
          <p className="text-sm mt-0.5" style={{ color: "var(--muted-foreground)" }}>
            {org.name} — {monthName(parsePeriod(period).month, parsePeriod(period).year)}
          </p>
          {org.salesperson && org.salesperson.commission_for_plan > 0 && (
            <p className="text-xs mt-1" style={{ color: "var(--bo-success)" }}>
              Vendedor: {org.salesperson.name} · comisión: Q{Number(org.salesperson.commission_for_plan).toFixed(2)}
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--muted-foreground)" }}>
              Monto pagado ({currency})
            </label>
            <input type="number" step="0.01" min="0" required value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full text-sm px-3 py-2.5 rounded-lg outline-none" style={inputStyle} />
            {planPrice > 0 && (
              <p className="text-xs mt-1" style={{ color: "var(--muted-foreground)" }}>Precio pactado: {fmt(planPrice, currency)}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--muted-foreground)" }}>Notas (opcional)</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
              placeholder="Ej: Pagó vía transferencia, referencia #123"
              className="w-full text-sm px-3 py-2 rounded-lg outline-none resize-none" style={inputStyle} />
          </div>

          <div className="flex gap-2 pt-1">
            <button type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-lg text-sm font-semibold"
              style={{ backgroundColor: "#2563eb", color: "#ffffff", cursor: loading ? "not-allowed" : "pointer" }}>
              {loading ? "Guardando..." : "Confirmar pago"}
            </button>
            <button type="button" onClick={onClose}
              className="px-4 py-2.5 rounded-lg text-sm"
              style={{ backgroundColor: "var(--background)", color: "var(--muted-foreground)", border: "1px solid var(--border)" }}>
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── CSV export ───────────────────────────────────────────────────────────────
function exportCsv(data, period) {
  const rows = [
    ["Organización", "Email", "Plan", "Estado", "Moneda", "Precio", "Precio especial", "Vendedor", "Monto pagado", "Notas", "Registrado por", "Fecha pago"],
    ...(data?.data || []).map(({ organization: org, billing_record }) => [
      org.name, org.email,
      PLAN_LABEL[org.plan] || org.plan,
      org.status === "suspended" ? "Suspendida" : "Activa",
      org.billing_currency || "GTQ",
      Number(orgPrice(org) ?? 0).toFixed(2),
      org.has_custom_price ? "Sí" : "No",
      org.salesperson?.name || "",
      billing_record ? parseFloat(billing_record.amount_paid).toFixed(2) : "",
      billing_record?.notes || "",
      billing_record?.recorded_by || "",
      billing_record?.recorded_at ? new Date(billing_record.recorded_at).toLocaleDateString("es-GT") : "",
    ]),
  ];
  const csv  = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `facturacion-${period}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function BillingPage() {
  const now   = new Date();
  const [year,          setYear]          = useState(now.getFullYear());
  const [month,         setMonth]         = useState(now.getMonth() + 1);
  const [page,          setPage]          = useState(1);
  const [paymentFilter, setPaymentFilter] = useState("all"); // "all" | "unpaid" | "paid"

  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [modal,   setModal]   = useState(null);

  const period = formatPeriod(year, month);

  const fetchBilling = useCallback(async () => {
    setLoading(true);
    try {
      const res = await superadminApi.get("/api/superadmin/billing", {
        params: { period, page, payment_status: paymentFilter === "all" ? undefined : paymentFilter },
      });
      setData(res.data);
    } catch {
      toast.error("Error al cargar la facturación");
    } finally {
      setLoading(false);
    }
  }, [period, page, paymentFilter]);

  useEffect(() => { setPage(1); }, [period, paymentFilter]);
  useEffect(() => { fetchBilling(); }, [fetchBilling]);

  const prevMonth = () => { if (month === 1) { setMonth(12); setYear((y) => y - 1); } else setMonth((m) => m - 1); };
  const nextMonth = () => { if (month === 12) { setMonth(1); setYear((y) => y + 1); } else setMonth((m) => m + 1); };

  const handleUndoPayment = async (billingId, orgName) => {
    try {
      await superadminApi.delete(`/api/superadmin/billing/${billingId}`);
      toast.success(`Pago de ${orgName} eliminado`);
      fetchBilling();
    } catch {
      toast.error("Error al eliminar el pago");
    }
  };

  const handleToggleSuspend = async (org) => {
    const newStatus = org.status === "suspended" ? "active" : "suspended";
    try {
      await superadminApi.patch(`/api/superadmin/organizations/${org.id}/update_license`, { status: newStatus });
      toast.success(`${org.name} ${newStatus === "suspended" ? "suspendida" : "reactivada"}`);
      fetchBilling();
    } catch {
      toast.error("Error al cambiar el estado");
    }
  };

  const { summary } = data || {};

  const FILTERS = [
    { key: "all",    label: "Todos",     count: summary?.total_orgs },
    { key: "unpaid", label: "Sin pagar", count: summary?.pending },
    { key: "paid",   label: "Pagados",   count: summary?.paid },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "var(--foreground)" }}>Facturación</h1>
          <p className="text-sm mt-1" style={{ color: "var(--muted-foreground)" }}>Control manual de pagos por organización</p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button onClick={() => exportCsv(data, period)} disabled={!data || loading}
            className="text-xs font-medium px-3 py-2 rounded-lg disabled:opacity-40"
            style={{ backgroundColor: "var(--card)", color: "var(--muted-foreground)", border: "1px solid var(--border)" }}
            onMouseEnter={(e) => { if (!loading && data) e.currentTarget.style.color = "var(--foreground)"; }}
            onMouseLeave={(e) => (e.currentTarget.style.color = "var(--muted-foreground)")}>
            ↓ CSV
          </button>
          <div className="flex items-center gap-2">
            <button onClick={prevMonth}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-sm"
              style={{ backgroundColor: "var(--card)", color: "var(--muted-foreground)", border: "1px solid var(--border)" }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "var(--foreground)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "var(--muted-foreground)")}>←</button>
            <div className="px-4 py-1.5 rounded-lg text-sm font-semibold capitalize"
              style={{ backgroundColor: "var(--card)", color: "var(--foreground)", border: "1px solid var(--border)", minWidth: "160px", textAlign: "center" }}>
              {monthName(month, year)}
            </div>
            <button onClick={nextMonth}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-sm"
              style={{ backgroundColor: "var(--card)", color: "var(--muted-foreground)", border: "1px solid var(--border)" }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "var(--foreground)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "var(--muted-foreground)")}>→</button>
          </div>
        </div>
      </div>

      {/* Summary cards */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1,2,3,4].map((i) => (
            <div key={i} className="rounded-xl p-5 animate-pulse"
              style={{ backgroundColor: "var(--card)", border: "1px solid var(--border)", height: "90px" }} />
          ))}
        </div>
      ) : summary ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <SummaryCard label="Esperado"
            value={`Q${summary.total_expected_gtq.toLocaleString("es-GT", { minimumFractionDigits: 2 })}`}
            sub={`${summary.total_expected_usd > 0 ? `+ ${fmt(summary.total_expected_usd, "USD")} · ` : ""}${summary.total_orgs} organización${summary.total_orgs !== 1 ? "es" : ""} activas`}
            color="var(--muted-foreground)" />
          <SummaryCard label="Cobrado"
            value={`Q${summary.total_collected_gtq.toLocaleString("es-GT", { minimumFractionDigits: 2 })}`}
            sub={`${summary.total_collected_usd > 0 ? `+ ${fmt(summary.total_collected_usd, "USD")} · ` : ""}${summary.paid} pago${summary.paid !== 1 ? "s" : ""} registrado${summary.paid !== 1 ? "s" : ""}`}
            color="#22c55e" />
          <SummaryCard label="Pendiente"
            value={`Q${(summary.total_expected_gtq - summary.total_collected_gtq).toLocaleString("es-GT", { minimumFractionDigits: 2 })}`}
            sub={`${summary.total_expected_usd > 0 ? `+ ${fmt((summary.total_expected_usd || 0) - (summary.total_collected_usd || 0), "USD")} · ` : ""}${summary.pending} sin pagar`}
            color={summary.pending > 0 ? "#f59e0b" : "#22c55e"} />
          <SummaryCard label="Completado"
            value={summary.total_orgs > 0 ? `${Math.round((summary.paid / summary.total_orgs) * 100)}%` : "—"}
            sub={`${summary.paid} / ${summary.total_orgs}`}
            color={summary.pending === 0 && summary.total_orgs > 0 ? "#22c55e" : "var(--foreground)"} />
        </div>
      ) : null}

      {/* Comisiones generadas */}
      {!loading && summary && <CommissionPanel summary={summary} period={period} />}

      {/* Filtro de estado de pago */}
      <div className="flex items-center gap-1 rounded-xl p-1"
        style={{ backgroundColor: "var(--card)", border: "1px solid var(--border)", width: "fit-content" }}>
        {FILTERS.map(({ key, label, count }) => (
          <button key={key} onClick={() => setPaymentFilter(key)}
            className="flex items-center gap-2 text-xs font-medium px-4 py-2 rounded-lg transition-colors"
            style={paymentFilter === key
              ? { backgroundColor: "var(--background)", color: "var(--foreground)", border: "1px solid var(--border)" }
              : { color: "var(--muted-foreground)", border: "1px solid transparent" }}>
            {label}
            {count !== undefined && (
              <span className="text-xs font-bold px-1.5 py-0.5 rounded-full"
                style={{
                  backgroundColor: paymentFilter === key ? "var(--border)" : "var(--background)",
                  color: key === "unpaid" && count > 0 ? "#f59e0b" : "var(--muted-foreground)",
                }}>
                {count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tabla */}
      <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        <table className="w-full" style={{ backgroundColor: "var(--card)" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid var(--border)", backgroundColor: "var(--background)" }}>
              {["Organización", "Plan", "Precio", "Vendedor", "Estado", `Pago ${monthName(month, year)}`, "Acciones"].map((h) => (
                <th key={h} className="text-left px-5 py-3 text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--muted-foreground)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} style={{ borderBottom: "1px solid var(--border)" }}>
                  {Array.from({ length: 7 }).map((_, j) => (
                    <td key={j} className="px-5 py-4">
                      <div className="h-4 rounded animate-pulse"
                        style={{ backgroundColor: "var(--border)", width: j === 0 ? "140px" : "80px" }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : data?.data?.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-sm" style={{ color: "var(--muted-foreground)" }}>
                  {paymentFilter === "unpaid" ? "Todos los clientes han pagado este mes 🎉" :
                   paymentFilter === "paid"   ? "Sin pagos registrados este mes" :
                   "No hay organizaciones de pago registradas"}
                </td>
              </tr>
            ) : (
              data?.data?.map(({ organization: org, billing_record }) => (
                <tr key={org.id} style={{ borderBottom: "1px solid var(--border)" }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--background)")}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}>

                  {/* Organización */}
                  <td className="px-5 py-4">
                    <p className="text-sm font-medium" style={{ color: "var(--foreground)" }}>{org.name}</p>
                    <a href={`mailto:${org.email}`} className="text-xs hover:underline block" style={{ color: "var(--muted-foreground)" }}>
                      {org.email}
                    </a>
                    {org.phone && (
                      <a href={`tel:${org.phone}`} className="text-xs font-medium hover:underline block mt-0.5"
                        style={{ color: "#3b82f6" }}>{org.phone}</a>
                    )}
                  </td>

                  {/* Plan */}
                  <td className="px-5 py-4">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                      style={{
                        color: PLAN_COLOR[org.plan] || "var(--muted-foreground)",
                        backgroundColor: `${PLAN_COLOR[org.plan]}18`,
                        border: `1px solid ${PLAN_COLOR[org.plan]}44`,
                      }}>
                      {PLAN_LABEL[org.plan] || org.plan}
                    </span>
                  </td>

                  {/* Precio */}
                  <td className="px-5 py-4">
                    <p className="text-sm font-medium" style={{ color: org.has_custom_price ? "#f59e0b" : "var(--muted-foreground)" }}>
                      {fmt(orgPrice(org), org.billing_currency)}
                    </p>
                    {org.has_custom_price && (
                      <p className="text-xs" style={{ color: "var(--bo-warning)" }}>especial</p>
                    )}
                  </td>

                  {/* Vendedor */}
                  <td className="px-5 py-4">
                    {org.salesperson ? (
                      <div>
                        <p className="text-xs font-medium" style={{ color: "var(--muted-foreground)" }}>{org.salesperson.name}</p>
                        {org.salesperson.commission_for_plan > 0 ? (
                          <p className="text-xs font-semibold" style={{ color: "var(--bo-success)" }}>
                            Q{Number(org.salesperson.commission_for_plan).toFixed(0)}/mes
                          </p>
                        ) : (
                          <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>sin comisión</p>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs" style={{ color: "var(--muted-foreground)" }}>—</span>
                    )}
                  </td>

                  {/* Estado cuenta */}
                  <td className="px-5 py-4">
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full"
                      style={org.status === "suspended"
                        ? { color: "var(--bo-danger)", backgroundColor: "#450a0a33", border: "1px solid #7f1d1d" }
                        : { color: "var(--bo-success)", backgroundColor: "#14532d33", border: "1px solid #166534" }}>
                      {org.status === "suspended" ? "Suspendida" : "Activa"}
                    </span>
                  </td>

                  {/* Estado pago */}
                  <td className="px-5 py-4">
                    {billing_record ? (
                      <div>
                        <span className="text-xs font-semibold" style={{ color: "var(--bo-success)" }}>✓ Pagado</span>
                        <p className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>
                          {fmt(billing_record.amount_paid, billing_record.currency)} · {formatDate(billing_record.recorded_at)}
                        </p>
                        {billing_record.notes && (
                          <p className="text-xs mt-0.5 italic" style={{ color: "var(--muted-foreground)" }}>{billing_record.notes}</p>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs font-medium" style={{ color: "var(--bo-warning)" }}>⏳ Pendiente</span>
                    )}
                  </td>

                  {/* Acciones */}
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      {billing_record ? (
                        <button onClick={() => handleUndoPayment(billing_record.id, org.name)}
                          className="text-xs px-2.5 py-1.5 rounded-lg transition-colors"
                          style={{ color: "var(--muted-foreground)", backgroundColor: "var(--background)", border: "1px solid var(--border)" }}
                          onMouseEnter={(e) => { e.currentTarget.style.color = "#ef4444"; e.currentTarget.style.borderColor = "#7f1d1d"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted-foreground)"; e.currentTarget.style.borderColor = "var(--border)"; }}>
                          Deshacer
                        </button>
                      ) : (
                        <button onClick={() => setModal({ org, planPrice: orgPrice(org) })}
                          className="text-xs px-2.5 py-1.5 rounded-lg font-medium transition-colors"
                          style={{ color: "#ffffff", backgroundColor: "#2563eb", border: "1px solid #2563eb" }}
                          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#1d4ed8")}
                          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "#2563eb")}>
                          Registrar pago
                        </button>
                      )}
                      <button onClick={() => handleToggleSuspend(org)}
                        className="text-xs px-2.5 py-1.5 rounded-lg transition-colors"
                        style={org.status === "suspended"
                          ? { color: "var(--bo-success)", backgroundColor: "#14532d33", border: "1px solid #166534" }
                          : { color: "var(--bo-danger)", backgroundColor: "#450a0a33", border: "1px solid #7f1d1d" }}>
                        {org.status === "suspended" ? "Reactivar" : "Suspender"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Paginación */}
      {data?.pagination && data.pagination.pages > 1 && (
        <div className="flex items-center justify-between px-1">
          <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>
            Página {data.pagination.page} de {data.pagination.pages} — {data.pagination.count} organizaciones
          </p>
          <div className="flex items-center gap-2">
            <button onClick={() => setPage((p) => p - 1)} disabled={data.pagination.page === 1}
              className="text-xs font-medium px-3 py-1.5 rounded-lg"
              style={{ border: "1px solid var(--border)", backgroundColor: "var(--card)",
                color: data.pagination.page === 1 ? "var(--border)" : "var(--muted-foreground)",
                cursor: data.pagination.page === 1 ? "not-allowed" : "pointer" }}>
              ← Anterior
            </button>
            <button onClick={() => setPage((p) => p + 1)} disabled={data.pagination.page === data.pagination.pages}
              className="text-xs font-medium px-3 py-1.5 rounded-lg"
              style={{ border: "1px solid var(--border)", backgroundColor: "var(--card)",
                color: data.pagination.page === data.pagination.pages ? "var(--border)" : "var(--muted-foreground)",
                cursor: data.pagination.page === data.pagination.pages ? "not-allowed" : "pointer" }}>
              Siguiente →
            </button>
          </div>
        </div>
      )}

      {modal && (
        <PaymentModal org={modal.org} planPrice={modal.planPrice} period={period}
          onClose={() => setModal(null)} onSaved={() => fetchBilling()} />
      )}
    </div>
  );
}
