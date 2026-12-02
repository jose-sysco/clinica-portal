"use client";

import { useState, useEffect, useCallback } from "react";
import superadminApi from "@/lib/superadminApi";
import { toast } from "sonner";
import MonthPicker from "@/components/backoffice/MonthPicker";

const PLANS = [
  { key: "basic",        label: "Básico",      color: "#3b82f6" },
  { key: "professional", label: "Profesional", color: "#8b5cf6" },
  { key: "enterprise",   label: "Empresarial", color: "#06b6d4" },
];

const EMPTY_FORM = {
  name: "", email: "", phone: "",
  commission_by_plan: { basic: "", professional: "", enterprise: "" },
};

// ─── Modal crear/editar vendedor ────────────────────────────────────────────
function SalespersonModal({ title, form, setForm, onSave, onClose, saving }) {
  const inputStyle = { backgroundColor: "var(--background)", border: "1px solid var(--border)", color: "var(--foreground)" };

  const totalMonthly = PLANS.reduce((sum, p) => {
    const v = parseFloat(form.commission_by_plan[p.key] || 0);
    return sum + (isNaN(v) ? 0 : v);
  }, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ backgroundColor: "rgba(0,0,0,0.7)" }} onClick={onClose}>
      <div className="rounded-xl p-6 w-full max-w-md space-y-5"
        style={{ backgroundColor: "var(--card)", border: "1px solid var(--border)" }}
        onClick={(e) => e.stopPropagation()}>
        <p className="text-base font-semibold" style={{ color: "var(--foreground)" }}>{title}</p>

        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium block mb-1.5" style={{ color: "var(--muted-foreground)" }}>
              Nombre <span style={{ color: "var(--bo-danger)" }}>*</span>
            </label>
            <input type="text" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Nombre completo"
              className="w-full text-sm px-3 py-2 rounded-lg outline-none" style={inputStyle} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium block mb-1.5" style={{ color: "var(--muted-foreground)" }}>Email</label>
              <input type="email" value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="correo@ejemplo.com"
                className="w-full text-sm px-3 py-2 rounded-lg outline-none" style={inputStyle} />
            </div>
            <div>
              <label className="text-xs font-medium block mb-1.5" style={{ color: "var(--muted-foreground)" }}>Teléfono</label>
              <input type="text" value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+502 0000-0000"
                className="w-full text-sm px-3 py-2 rounded-lg outline-none" style={inputStyle} />
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--muted-foreground)" }}>
              Comisión fija por plan
            </p>
            <span className="text-xs" style={{ color: "var(--muted-foreground)" }}>monto en GTQ por cliente/mes</span>
          </div>
          <div className="space-y-2">
            {PLANS.map((plan) => (
              <div key={plan.key} className="flex items-center gap-3 rounded-lg px-3 py-2"
                style={{ backgroundColor: "var(--background)", border: "1px solid var(--border)" }}>
                <span className="text-xs font-semibold w-20 shrink-0" style={{ color: plan.color }}>{plan.label}</span>
                <span className="text-xs" style={{ color: "var(--muted-foreground)" }}>Q</span>
                <input
                  type="number" min="0" step="1"
                  value={form.commission_by_plan[plan.key]}
                  onChange={(e) => setForm({
                    ...form,
                    commission_by_plan: { ...form.commission_by_plan, [plan.key]: e.target.value },
                  })}
                  placeholder="0"
                  className="flex-1 text-sm px-2 py-1.5 rounded-lg outline-none bg-transparent"
                  style={{ color: "var(--foreground)" }} />
                {form.commission_by_plan[plan.key] > 0 && (
                  <span className="text-xs shrink-0" style={{ color: "var(--bo-success)" }}>
                    Q{parseFloat(form.commission_by_plan[plan.key]).toFixed(0)}/cliente
                  </span>
                )}
              </div>
            ))}
          </div>
          {totalMonthly > 0 && (
            <p className="text-xs mt-2" style={{ color: "var(--muted-foreground)" }}>
              Ejemplo: si tiene 1 cliente de cada plan → Q{totalMonthly.toFixed(0)}/mes
            </p>
          )}
        </div>

        <div className="flex gap-3 justify-end pt-1">
          <button onClick={onClose}
            className="text-xs px-4 py-2 rounded-lg"
            style={{ color: "var(--muted-foreground)", border: "1px solid var(--border)" }}>Cancelar</button>
          <button onClick={onSave} disabled={saving || !form.name}
            className="text-xs font-semibold px-4 py-2 rounded-lg disabled:opacity-50"
            style={{ backgroundColor: "#2563eb", color: "#ffffff" }}>
            {saving ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal de pagos de un vendedor ──────────────────────────────────────────
function fmtPeriod(str) {
  if (!str) return "";
  const [y, m] = str.split("-");
  return new Date(Number(y), Number(m) - 1, 1)
    .toLocaleDateString("es-GT", { month: "long", year: "numeric" });
}

function PaymentsModal({ salesperson, onClose }) {
  const [payments, setPayments]       = useState([]);
  const [loading, setLoading]         = useState(true);
  const [showForm, setShowForm]       = useState(false);
  const [preview, setPreview]         = useState(null);
  const [loadingPreview, setLPreview] = useState(false);
  const [period, setPeriod]           = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [amount, setAmount]           = useState("");
  const [notes, setNotes]             = useState("");
  const [saving, setSaving]           = useState(false);

  const base = `/api/superadmin/salespersons/${salesperson.id}/payments`;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await superadminApi.get(base);
      setPayments(r.data);
    } catch {
      toast.error("Error al cargar pagos");
    } finally {
      setLoading(false);
    }
  }, [base]);

  useEffect(() => { load(); }, [load]);

  const fetchPreview = async (p) => {
    setLPreview(true);
    setPreview(null);
    try {
      const r = await superadminApi.get(`${base}/preview`, { params: { period: p } });
      setPreview(r.data);
      setAmount(String(r.data.calculated_amount));
    } catch {
      toast.error("Error al calcular monto");
    } finally {
      setLPreview(false);
    }
  };

  const handleOpenForm = () => { setShowForm(true); fetchPreview(period); };

  const handlePeriodChange = (val) => {
    setPeriod(val);
    if (showForm) fetchPreview(val);
  };

  const handleCreate = async () => {
    setSaving(true);
    try {
      await superadminApi.post(base, { period, amount: parseFloat(amount), notes: notes || undefined });
      toast.success("Período registrado");
      setShowForm(false);
      setNotes("");
      await load();
    } catch (err) {
      toast.error(err.response?.data?.errors?.[0] || "Error al registrar");
    } finally {
      setSaving(false);
    }
  };

  const togglePaid = async (p) => {
    try {
      await superadminApi.patch(`${base}/${p.id}`, { paid: !p.paid });
      toast.success(p.paid ? "Revertido a pendiente" : "Marcado como pagado");
      await load();
    } catch { toast.error("Error al actualizar"); }
  };

  const handleDelete = async (p) => {
    try {
      await superadminApi.delete(`${base}/${p.id}`);
      toast.success("Período eliminado");
      await load();
    } catch { toast.error("Error al eliminar"); }
  };

  const inp = { backgroundColor: "var(--background)", border: "1px solid var(--border)", color: "var(--foreground)" };

  const pending = payments.filter((p) => !p.paid);
  const paid    = payments.filter((p) => p.paid);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ backgroundColor: "rgba(0,0,0,0.75)" }} onClick={onClose}>
      <div className="rounded-xl w-full max-w-4xl max-h-[88vh] flex flex-col"
        style={{ backgroundColor: "var(--card)", border: "1px solid var(--border)" }}
        onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between px-7 py-5"
          style={{ borderBottom: "1px solid var(--border)" }}>
          <div>
            <p className="text-lg font-bold" style={{ color: "var(--foreground)" }}>
              Cuentas por pagar
            </p>
            <p className="text-sm mt-0.5" style={{ color: "var(--muted-foreground)" }}>{salesperson.name}</p>
          </div>
          <div className="flex items-center gap-3">
            {!showForm && (
              <button onClick={handleOpenForm}
                className="text-sm font-semibold px-4 py-2 rounded-lg"
                style={{ backgroundColor: "#2563eb", color: "#fff" }}>
                + Registrar período
              </button>
            )}
            <button onClick={onClose}
              className="text-sm px-4 py-2 rounded-lg"
              style={{ color: "var(--muted-foreground)", border: "1px solid var(--border)" }}>
              Cerrar
            </button>
          </div>
        </div>

        {/* Formulario nuevo período */}
        {showForm && (
          <div className="px-7 py-5" style={{ borderBottom: "1px solid var(--border)", backgroundColor: "#161f2e" }}>
            <p className="text-xs font-semibold uppercase tracking-widest mb-4" style={{ color: "var(--muted-foreground)" }}>
              Nuevo período
            </p>
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div>
                <label className="text-xs font-medium block mb-2" style={{ color: "var(--muted-foreground)" }}>Período</label>
                <MonthPicker value={period} onChange={handlePeriodChange} />
              </div>
              <div>
                <label className="text-xs font-medium block mb-2" style={{ color: "var(--muted-foreground)" }}>
                  Monto (Q)
                  {loadingPreview && <span className="ml-2 text-xs" style={{ color: "var(--muted-foreground)" }}>calculando...</span>}
                </label>
                <input type="number" min="0" step="0.01" value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full text-sm px-3 py-2 rounded-lg outline-none" style={inp} />
              </div>
              <div>
                <label className="text-xs font-medium block mb-2" style={{ color: "var(--muted-foreground)" }}>Notas (opcional)</label>
                <input type="text" value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej: transferencia bancaria"
                  className="w-full text-sm px-3 py-2 rounded-lg outline-none" style={inp} />
              </div>
            </div>

            {preview && preview.breakdown.length > 0 && (
              <div className="rounded-lg px-4 py-3 mb-4"
                style={{ backgroundColor: "var(--background)", border: "1px solid var(--border)" }}>
                <p className="text-xs mb-2" style={{ color: "var(--muted-foreground)" }}>
                  Desglose automático — {preview.orgs_count} cliente{preview.orgs_count !== 1 ? "s" : ""} activos
                </p>
                <div className="flex flex-wrap gap-3">
                  {preview.breakdown.map((b, i) => (
                    <div key={i} className="flex items-center gap-2 rounded-lg px-3 py-1.5"
                      style={{ backgroundColor: "var(--card)" }}>
                      <span className="text-xs" style={{ color: "var(--muted-foreground)" }}>{b.name}</span>
                      <span className="text-xs font-semibold" style={{ color: "var(--bo-success)" }}>Q{b.commission.toFixed(0)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowForm(false)}
                className="text-sm px-4 py-2 rounded-lg"
                style={{ color: "var(--muted-foreground)", border: "1px solid var(--border)" }}>Cancelar</button>
              <button onClick={handleCreate} disabled={saving || !amount}
                className="text-sm font-semibold px-5 py-2 rounded-lg disabled:opacity-50"
                style={{ backgroundColor: "#2563eb", color: "#fff" }}>
                {saving ? "Guardando..." : "Registrar"}
              </button>
            </div>
          </div>
        )}

        {/* Lista */}
        <div className="overflow-y-auto flex-1 px-7 py-5 space-y-6" style={{ backgroundColor: "var(--background)" }}>
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="w-7 h-7 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : payments.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>Sin períodos registrados</p>
              <p className="text-xs mt-2" style={{ color: "var(--card)" }}>
                Usa "Registrar período" para comenzar el seguimiento
              </p>
            </div>
          ) : (
            <>
              {pending.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "var(--muted-foreground)" }}>
                    Pendientes ({pending.length})
                  </p>
                  <div className="space-y-2">
                    {pending.map((p) => (
                      <div key={p.id} className="flex items-center gap-5 rounded-xl px-5 py-4"
                        style={{ backgroundColor: "var(--card)", border: "1px solid var(--border)" }}>
                        <div className="w-36 shrink-0">
                          <p className="text-sm font-semibold capitalize" style={{ color: "var(--foreground)" }}>
                            {fmtPeriod(p.period)}
                          </p>
                        </div>
                        <div className="w-28 shrink-0">
                          <p className="text-lg font-bold" style={{ color: "var(--bo-success)" }}>
                            Q{Number(p.amount).toFixed(2)}
                          </p>
                        </div>
                        <div className="flex-1">
                          <span className="text-xs font-semibold px-3 py-1 rounded-full"
                            style={{ backgroundColor: "#78350f33", color: "var(--bo-warning)", border: "1px solid #92400e55" }}>
                            Pendiente
                          </span>
                        </div>
                        {p.notes && (
                          <p className="text-xs italic flex-1" style={{ color: "var(--muted-foreground)" }}>{p.notes}</p>
                        )}
                        <div className="flex items-center gap-2 shrink-0">
                          <button onClick={() => togglePaid(p)}
                            className="text-sm font-semibold px-4 py-1.5 rounded-lg"
                            style={{ backgroundColor: "#14532d33", color: "var(--bo-success)", border: "1px solid #15803d55" }}>
                            Marcar pagado
                          </button>
                          <button onClick={() => handleDelete(p)}
                            className="text-sm px-3 py-1.5 rounded-lg"
                            style={{ color: "var(--bo-danger)", border: "1px solid #450a0a55" }}>
                            Eliminar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {paid.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "var(--muted-foreground)" }}>
                    Pagados ({paid.length})
                  </p>
                  <div className="space-y-2">
                    {paid.map((p) => (
                      <div key={p.id} className="flex items-center gap-5 rounded-xl px-5 py-4"
                        style={{ backgroundColor: "#111827", border: "1px solid var(--border)" }}>
                        <div className="w-36 shrink-0">
                          <p className="text-sm font-semibold capitalize" style={{ color: "var(--muted-foreground)" }}>
                            {fmtPeriod(p.period)}
                          </p>
                        </div>
                        <div className="w-28 shrink-0">
                          <p className="text-base font-bold" style={{ color: "var(--muted-foreground)" }}>
                            Q{Number(p.amount).toFixed(2)}
                          </p>
                        </div>
                        <div className="flex-1">
                          <span className="text-xs font-semibold px-3 py-1 rounded-full"
                            style={{ backgroundColor: "#14532d22", color: "var(--bo-success)", border: "1px solid #15803d33" }}>
                            Pagado
                          </span>
                        </div>
                        <div className="flex-1">
                          {p.paid_by && (
                            <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>
                              {p.paid_by} · {new Date(p.paid_at).toLocaleDateString("es-GT")}
                            </p>
                          )}
                          {p.notes && (
                            <p className="text-xs italic" style={{ color: "var(--muted-foreground)" }}>{p.notes}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button onClick={() => togglePaid(p)}
                            className="text-xs px-3 py-1.5 rounded-lg"
                            style={{ color: "var(--muted-foreground)", border: "1px solid var(--border)" }}>
                            Revertir
                          </button>
                          <button onClick={() => handleDelete(p)}
                            className="text-xs px-3 py-1.5 rounded-lg"
                            style={{ color: "var(--muted-foreground)", border: "1px solid var(--border)" }}>
                            Eliminar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Página principal ────────────────────────────────────────────────────────
export default function SalespersonsPage() {
  const [salespersons, setSalespersons] = useState([]);
  const [loading, setLoading]           = useState(true);
  const [modal, setModal]               = useState(null);
  const [form, setForm]                 = useState(EMPTY_FORM);
  const [saving, setSaving]             = useState(false);
  const [paymentsFor, setPaymentsFor]   = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const r = await superadminApi.get("/api/superadmin/salespersons");
      setSalespersons(r.data);
    } catch {
      toast.error("Error al cargar vendedores");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => { setForm(EMPTY_FORM); setModal("create"); };
  const openEdit   = (sp) => {
    setForm({
      name:  sp.name,
      email: sp.email || "",
      phone: sp.phone || "",
      commission_by_plan: {
        basic:        sp.commission_by_plan?.basic        ?? "",
        professional: sp.commission_by_plan?.professional ?? "",
        enterprise:   sp.commission_by_plan?.enterprise   ?? "",
      },
    });
    setModal(sp);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        name:  form.name,
        email: form.email || undefined,
        phone: form.phone || undefined,
        commission_by_plan: {
          basic:        parseFloat(form.commission_by_plan.basic        || 0),
          professional: parseFloat(form.commission_by_plan.professional || 0),
          enterprise:   parseFloat(form.commission_by_plan.enterprise   || 0),
        },
      };
      if (modal === "create") {
        await superadminApi.post("/api/superadmin/salespersons", payload);
        toast.success("Vendedor creado");
      } else {
        await superadminApi.patch(`/api/superadmin/salespersons/${modal.id}`, payload);
        toast.success("Vendedor actualizado");
      }
      setModal(null);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.errors?.[0] || "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate  = async (sp) => {
    try {
      await superadminApi.delete(`/api/superadmin/salespersons/${sp.id}`);
      toast.success(`${sp.name} desactivado`);
      await load();
    } catch { toast.error("Error al desactivar"); }
  };

  const handleReactivate = async (sp) => {
    try {
      await superadminApi.patch(`/api/superadmin/salespersons/${sp.id}`, { active: true });
      toast.success(`${sp.name} reactivado`);
      await load();
    } catch { toast.error("Error al reactivar"); }
  };

  const active   = salespersons.filter((s) => s.active);
  const inactive = salespersons.filter((s) => !s.active);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "var(--foreground)" }}>Vendedores</h1>
          <p className="text-sm mt-1" style={{ color: "var(--muted-foreground)" }}>
            Gestiona el equipo de ventas, comisiones y cuentas por pagar
          </p>
        </div>
        <button onClick={openCreate}
          className="text-sm font-semibold px-4 py-2 rounded-lg"
          style={{ backgroundColor: "#2563eb", color: "#ffffff" }}>
          + Nuevo vendedor
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Activos */}
          <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
            <div className="px-5 py-4"
              style={{ backgroundColor: "var(--card)", borderBottom: "1px solid var(--border)" }}>
              <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--muted-foreground)" }}>
                Activos ({active.length})
              </p>
            </div>
            {active.length === 0 ? (
              <div className="py-12 text-center" style={{ backgroundColor: "var(--background)" }}>
                <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>Sin vendedores activos</p>
              </div>
            ) : (
              <table className="w-full" style={{ backgroundColor: "var(--background)" }}>
                <thead>
                  <tr style={{ backgroundColor: "var(--card)", borderBottom: "1px solid var(--border)" }}>
                    {["Vendedor", "Contacto", "Básico", "Profesional", "Empresarial", "Clientes", ""].map((h) => (
                      <th key={h} className="text-left px-5 py-2 text-xs font-semibold uppercase tracking-wider"
                        style={{ color: "var(--muted-foreground)" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {active.map((sp, i) => (
                    <tr key={sp.id}
                      style={{ borderBottom: i < active.length - 1 ? "1px solid var(--border)" : "none" }}>
                      <td className="px-5 py-3">
                        <p className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>{sp.name}</p>
                      </td>
                      <td className="px-5 py-3">
                        <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>{sp.email || "—"}</p>
                        <p className="text-xs" style={{ color: "#3b82f6" }}>{sp.phone || ""}</p>
                      </td>
                      {PLANS.map((plan) => (
                        <td key={plan.key} className="px-5 py-3">
                          {sp.commission_by_plan?.[plan.key] > 0 ? (
                            <span className="text-sm font-bold" style={{ color: plan.color }}>
                              Q{Number(sp.commission_by_plan[plan.key]).toFixed(0)}
                            </span>
                          ) : (
                            <span className="text-xs" style={{ color: "var(--muted-foreground)" }}>—</span>
                          )}
                        </td>
                      ))}
                      <td className="px-5 py-3">
                        <span className="text-sm" style={{ color: "var(--muted-foreground)" }}>{sp.organizations_count}</span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center gap-2 justify-end">
                          <button onClick={() => setPaymentsFor(sp)}
                            className="text-xs px-3 py-1.5 rounded-lg"
                            style={{ color: "var(--bo-success)", backgroundColor: "#14532d22", border: "1px solid #14532d44" }}>
                            Pagos
                          </button>
                          <button onClick={() => openEdit(sp)}
                            className="text-xs px-3 py-1.5 rounded-lg"
                            style={{ color: "#3b82f6", backgroundColor: "#1e40af22", border: "1px solid #1e40af44" }}>
                            Editar
                          </button>
                          <button onClick={() => handleDeactivate(sp)}
                            className="text-xs px-3 py-1.5 rounded-lg"
                            style={{ color: "var(--bo-danger)", backgroundColor: "#450a0a22", border: "1px solid #450a0a44" }}>
                            Desactivar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Inactivos */}
          {inactive.length > 0 && (
            <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
              <div className="px-5 py-4" style={{ backgroundColor: "var(--background)", borderBottom: "1px solid var(--border)" }}>
                <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--muted-foreground)" }}>
                  Inactivos ({inactive.length})
                </p>
              </div>
              <div style={{ backgroundColor: "#0a0f1a" }}>
                {inactive.map((sp, i) => (
                  <div key={sp.id} className="flex items-center justify-between px-5 py-3"
                    style={{ borderBottom: i < inactive.length - 1 ? "1px solid var(--border)" : "none" }}>
                    <div>
                      <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>{sp.name}</p>
                      <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>{sp.email || ""}</p>
                    </div>
                    <button onClick={() => handleReactivate(sp)}
                      className="text-xs px-3 py-1.5 rounded-lg"
                      style={{ color: "var(--muted-foreground)", border: "1px solid var(--border)" }}>
                      Reactivar
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {modal && (
        <SalespersonModal
          title={modal === "create" ? "Nuevo vendedor" : `Editar: ${modal.name}`}
          form={form} setForm={setForm}
          onSave={handleSave} onClose={() => setModal(null)}
          saving={saving}
        />
      )}

      {paymentsFor && (
        <PaymentsModal
          salesperson={paymentsFor}
          onClose={() => setPaymentsFor(null)}
        />
      )}
    </div>
  );
}
