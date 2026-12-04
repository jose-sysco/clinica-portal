"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { Button, Field, Input, Modal, Select, Textarea, PLAN_LABEL, STATUS_LABEL } from "./ui";

export const CLINIC_TYPE_OPTIONS = [
  { value: "veterinary",    label: "Veterinaria" },
  { value: "pediatric",     label: "Pediatría" },
  { value: "general",       label: "Medicina General" },
  { value: "dental",        label: "Odontología" },
  { value: "psychology",    label: "Psicología" },
  { value: "physiotherapy", label: "Fisioterapia" },
  { value: "nutrition",     label: "Nutrición" },
  { value: "beauty",        label: "Estética y Belleza" },
  { value: "coaching",      label: "Coaching" },
  { value: "legal",         label: "Servicios Legales" },
  { value: "fitness",       label: "Fitness y Deporte" },
];

export const TIMEZONE_OPTIONS = [
  { value: "America/Guatemala",    label: "Guatemala (UTC-6)" },
  { value: "America/Mexico_City",  label: "Ciudad de México (UTC-6/-5)" },
  { value: "America/Tegucigalpa",  label: "Honduras (UTC-6)" },
  { value: "America/El_Salvador",  label: "El Salvador (UTC-6)" },
  { value: "America/Managua",      label: "Nicaragua (UTC-6)" },
  { value: "America/Costa_Rica",   label: "Costa Rica (UTC-6)" },
  { value: "America/Panama",       label: "Panamá (UTC-5)" },
  { value: "America/Bogota",       label: "Colombia (UTC-5)" },
  { value: "America/Lima",         label: "Perú (UTC-5)" },
  { value: "America/Santiago",     label: "Chile (UTC-4/-3)" },
  { value: "America/Argentina/Buenos_Aires", label: "Argentina (UTC-3)" },
  { value: "America/Sao_Paulo",    label: "Brasil (UTC-3)" },
  { value: "America/New_York",     label: "Nueva York (UTC-5/-4)" },
  { value: "America/Los_Angeles",  label: "Los Ángeles (UTC-8/-7)" },
  { value: "Europe/Madrid",        label: "España (UTC+1/+2)" },
];

const toDateInput = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : "");

export function LicenseDialog({ open, onOpenChange, customer, onSaved }) {
  const [form, setForm] = useState({});
  const [salespersons, setSalespersons] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !customer) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm({
      plan: customer.plan,
      status: customer.status,
      trial_ends_at: toDateInput(customer.trial_ends_at),
      locked_price_monthly: customer.has_custom_price ? customer.locked_price_monthly : "",
      locked_price_monthly_usd: customer.locked_price_monthly_usd ?? "",
      billing_currency: customer.billing_currency || "GTQ",
      max_doctors_override: customer.max_doctors_override ?? "",
      max_patients_override: customer.max_patients_override ?? "",
      salesperson_id: customer.salesperson?.id ?? "",
      billing_starts_on: customer.billing_starts_on ? customer.billing_starts_on.slice(0, 7) : "",
      notes: "",
    });
    backofficeApi.get("/api/superadmin/salespersons").then(({ data }) => setSalespersons(data)).catch(() => setSalespersons([]));
  }, [open, customer]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const isUsd = form.billing_currency === "USD";

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        plan: form.plan,
        status: form.status,
        notes: form.notes || undefined,
        salesperson_id: form.salesperson_id || null,
      };
      if (form.plan === "trial" && form.trial_ends_at) payload.trial_ends_at = form.trial_ends_at;
      if (form.plan !== "trial" && form.billing_starts_on) payload.billing_starts_on = form.billing_starts_on;
      payload.billing_currency = form.billing_currency;
      // Sólo se edita y envía el precio de la moneda de cobro activa.
      if (form.billing_currency === "USD") {
        if (form.locked_price_monthly_usd !== "") payload.locked_price_monthly_usd = form.locked_price_monthly_usd;
      } else if (form.locked_price_monthly !== "") {
        payload.locked_price_monthly = form.locked_price_monthly;
      }
      payload.max_doctors_override  = form.max_doctors_override  === "" ? null : form.max_doctors_override;
      payload.max_patients_override = form.max_patients_override === "" ? null : form.max_patients_override;

      await backofficeApi.patch(`/api/superadmin/organizations/${customer.id}/update_license`, payload);
      toast.success("Licencia actualizada");
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      toast.error(apiError(err, "No se pudo actualizar la licencia"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Editar licencia" description={customer?.name} width="max-w-xl">
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Plan">
            <Select value={form.plan || ""} onChange={set("plan")}>
              {Object.entries(PLAN_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Estado">
            <Select value={form.status || ""} onChange={set("status")}>
              {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          {form.plan === "trial" && (
            <Field label="Fin de la prueba">
              <Input type="date" value={form.trial_ends_at || ""} onChange={set("trial_ends_at")} />
            </Field>
          )}
          {form.plan !== "trial" && (
            <Field label="Inicio de cobro" hint={customer?.plan === "trial" ? "Vacío = el mes en que pasa a pago" : "Primer mes que se le cobra"}>
              <Input type="month" value={form.billing_starts_on || ""} onChange={set("billing_starts_on")} />
            </Field>
          )}
          <Field label="Moneda de cobro" hint="La que ve el cliente y en la que paga">
            <Select value={form.billing_currency || "GTQ"} onChange={set("billing_currency")}>
              <option value="GTQ">GTQ (Quetzales)</option>
              <option value="USD">USD (Dólares)</option>
            </Select>
          </Field>
          <Field label="Precio pactado (GTQ)" hint={isUsd ? "Se cobra en USD" : "Vacío = precio del plan"}>
            <Input type="number" min="0" step="0.01" value={form.locked_price_monthly ?? ""} onChange={set("locked_price_monthly")}
                   disabled={isUsd} className={isUsd ? "cursor-not-allowed opacity-50" : undefined} />
          </Field>
          <Field label="Precio pactado (USD)" hint={isUsd ? "Obligatorio para cobrar en USD" : "Se cobra en GTQ"}>
            <Input type="number" min="0" step="0.01" value={form.locked_price_monthly_usd ?? ""} onChange={set("locked_price_monthly_usd")}
                   required={isUsd} disabled={!isUsd} className={!isUsd ? "cursor-not-allowed opacity-50" : undefined} />
          </Field>
          <Field label="Límite de doctores" hint="Vacío = el del plan">
            <Input type="number" min="0" step="1" value={form.max_doctors_override ?? ""} onChange={set("max_doctors_override")} />
          </Field>
          <Field label="Límite de pacientes" hint="Vacío = el del plan">
            <Input type="number" min="0" step="1" value={form.max_patients_override ?? ""} onChange={set("max_patients_override")} />
          </Field>
          {salespersons?.length > 0 && (
            <Field label="Vendedor">
              <Select value={form.salesperson_id ?? ""} onChange={set("salesperson_id")}>
                <option value="">Sin vendedor</option>
                {salespersons.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
          )}
        </div>
        {form.status === "suspended" && customer?.status !== "suspended" && (
          <p className="rounded-lg border border-[var(--bo-danger)]/30 bg-[var(--bo-danger)]/10 px-3 py-2 text-xs text-[var(--bo-danger)]">
            Al suspender, los usuarios de la clínica no podrán entrar hasta que se reactive.
          </p>
        )}
        <Field label="Nota del cambio" hint="Queda en el historial de licencia del cliente">
          <Textarea value={form.notes || ""} onChange={set("notes")} placeholder="Ej.: Upgrade acordado por llamada con la doctora" />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" variant="primary" loading={saving}>Guardar cambios</Button>
        </div>
      </form>
    </Modal>
  );
}

export function PaymentDialog({ open, onOpenChange, customer, onSaved }) {
  const thisMonth = new Date().toISOString().slice(0, 7);
  const [form, setForm] = useState({ period: thisMonth, amount_paid: "", currency: "GTQ", notes: "" });
  const currency = customer?.billing_currency || "GTQ";
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && customer) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm({ period: thisMonth, amount_paid: customer.billing_price ?? customer.monthly_price ?? "",
                currency: customer.billing_currency || "GTQ", notes: "" });
    }
  }, [open, customer, thisMonth]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await backofficeApi.post("/api/superadmin/billing", { organization_id: customer.id, ...form });
      toast.success("Pago registrado");
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      toast.error(apiError(err, "No se pudo registrar el pago"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Registrar pago" description={customer?.name} width="max-w-md">
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Mes que cubre"><Input type="month" value={form.period} onChange={set("period")} required /></Field>
          <Field label="Moneda" hint="La del cliente (se cambia en Licencia)">
            <Input value={currency} disabled readOnly />
          </Field>
        </div>
        <Field label="Monto"><Input type="number" min="0.01" step="0.01" value={form.amount_paid} onChange={set("amount_paid")} required /></Field>
        <Field label="Nota"><Input value={form.notes} onChange={set("notes")} placeholder="Ej.: Transferencia BI #12345" /></Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" variant="primary" loading={saving}>Registrar</Button>
        </div>
      </form>
    </Modal>
  );
}

// ── Datos de la clínica ──────────────────────────────────────────────────────
export function OrganizationDialog({ open, onOpenChange, customer, onSaved }) {
  const [form, setForm]     = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !customer) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm({
      name: customer.name || "", phone: customer.phone || "", address: customer.address || "",
      city: customer.city || "", country: customer.country || "", timezone: customer.timezone || "America/Guatemala",
      clinic_type: customer.clinic_type || "general", listed: customer.listed ?? true,
    });
  }, [open, customer]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const tzKnown = TIMEZONE_OPTIONS.some((o) => o.value === form.timezone);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await backofficeApi.patch(`/api/superadmin/organizations/${customer.id}`, form);
      toast.success("Datos de la clínica actualizados");
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      toast.error(err?.response?.data?.errors?.join(", ") || apiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Datos de la clínica" description={customer?.email} width="max-w-xl">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Nombre"><Input value={form.name || ""} onChange={set("name")} required /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Teléfono"><Input value={form.phone || ""} onChange={set("phone")} /></Field>
          <Field label="Tipo de clínica">
            <Select value={form.clinic_type || ""} onChange={set("clinic_type")}>
              {CLINIC_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          </Field>
          <Field label="Ciudad"><Input value={form.city || ""} onChange={set("city")} /></Field>
          <Field label="País"><Input value={form.country || ""} onChange={set("country")} /></Field>
        </div>
        <Field label="Dirección"><Input value={form.address || ""} onChange={set("address")} /></Field>
        <Field label="Zona horaria" hint="Define la hora de las citas y recordatorios de la clínica">
          <Select value={form.timezone || ""} onChange={set("timezone")}>
            {!tzKnown && form.timezone && <option value={form.timezone}>{form.timezone}</option>}
            {TIMEZONE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={!!form.listed} onChange={set("listed")} className="accent-blue-500" />
          Aparece en el directorio público de clínicas
        </label>
        <p className="text-xs text-muted-foreground">El correo de la cuenta no se puede cambiar.</p>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" variant="primary" loading={saving}>Guardar</Button>
        </div>
      </form>
    </Modal>
  );
}

// ── Funciones por cliente ────────────────────────────────────────────────────
const CATEGORY_LABEL = { core: "Principales", team: "Equipo", advanced: "Avanzado" };

export function FeaturesCard({ customer, canEdit, onSaved }) {
  const [editing, setEditing] = useState(null);
  const matrix = customer.feature_matrix || [];
  const exceptions = matrix.filter((f) => f.override);

  return (
    <section className="rounded-xl border border-border bg-card">
      <header className="flex items-start justify-between gap-3 px-5 pt-4">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Funciones</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Lo que incluye su plan {PLAN_LABEL[customer.plan]}{exceptions.length ? ` · ${exceptions.length} excepción(es)` : ""}
          </p>
        </div>
      </header>
      <div className="p-5 space-y-4">
        {Object.entries(CATEGORY_LABEL).map(([cat, label]) => (
          <div key={cat}>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
            <ul className="space-y-1">
              {matrix.filter((f) => f.category === cat).map((f) => (
                <li key={f.key} className="flex items-center justify-between gap-2 text-sm">
                  <span className={f.enabled ? "text-foreground" : "text-muted-foreground line-through decoration-muted-foreground/40"}>
                    {f.enabled ? "✓" : "—"} {f.label}
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {f.override && (
                      <span className="rounded-full border px-1.5 py-0.5 text-[10px]"
                            style={{ color: f.override.active ? "var(--bo-violet)" : "var(--muted-foreground)", borderColor: "currentColor" }}
                            title={[f.override.note, f.override.by && `por ${f.override.by}`].filter(Boolean).join(" · ")}>
                        {!f.override.active ? "vencida" : f.override.enabled ? "regalada" : "quitada"}
                        {f.override.until && ` hasta ${f.override.until.split("-").reverse().join("/")}`}
                      </span>
                    )}
                    {canEdit && !f.always_on && (
                      <button onClick={() => setEditing(f)} className="rounded px-1.5 py-0.5 text-[11px] text-primary hover:bg-accent">Cambiar</button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <FeatureOverrideDialog feature={editing} customer={customer} onOpenChange={(o) => !o && setEditing(null)} onSaved={onSaved} />
    </section>
  );
}

function FeatureOverrideDialog({ feature, customer, onOpenChange, onSaved }) {
  const [mode, setMode]     = useState("plan");
  const [until, setUntil]   = useState("");
  const [note, setNote]     = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!feature) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setMode(feature.override ? (feature.override.enabled ? "on" : "off") : "plan");
    setUntil(feature.override?.until || "");
    setNote(feature.override?.note || "");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [feature]);

  if (!feature) return null;

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await backofficeApi.patch(`/api/superadmin/organizations/${customer.id}/update_features`, {
        feature: feature.key,
        enabled: mode === "plan" ? null : mode === "on",
        until: mode === "plan" ? null : until || null,
        note: mode === "plan" ? null : note,
      });
      toast.success("Funciones actualizadas. Aplica de inmediato.");
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      toast.error(err?.response?.data?.errors?.join(", ") || apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <Modal open onOpenChange={onOpenChange} title={feature.label}
           description={`Su plan ${PLAN_LABEL[customer.plan]} ${feature.in_plan ? "la incluye" : "no la incluye"}.`}>
      <form onSubmit={submit} className="space-y-3">
        <div className="space-y-2 text-sm">
          {[
            ["plan", `Lo que diga el plan (${feature.in_plan ? "incluida" : "no incluida"})`],
            ["on", "Activarla para este cliente"],
            ["off", "Quitarla a este cliente"],
          ].map(([value, label]) => (
            <label key={value} className="flex items-center gap-2">
              <input type="radio" name="mode" value={value} checked={mode === value} onChange={() => setMode(value)} className="accent-blue-500" />
              {label}
            </label>
          ))}
        </div>
        {mode !== "plan" && (
          <>
            <Field label="Hasta (opcional)" hint="Vacío = sin vencimiento. Al vencer vuelve sola a lo que diga el plan.">
              <Input type="date" min={today} value={until} onChange={(e) => setUntil(e.target.value)} />
            </Field>
            <Field label="Nota (opcional)">
              <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Ej.: Prueba de inventario por 1 mes" />
            </Field>
          </>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" variant="primary" loading={saving}>Guardar</Button>
        </div>
      </form>
    </Modal>
  );
}
