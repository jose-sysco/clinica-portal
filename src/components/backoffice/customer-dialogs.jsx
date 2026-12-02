"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { Button, Field, Input, Modal, Select, Textarea, PLAN_LABEL, STATUS_LABEL } from "./ui";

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
      locked_price_monthly: customer.has_custom_price ? customer.monthly_price : "",
      max_doctors_override: customer.max_doctors_override ?? "",
      max_patients_override: customer.max_patients_override ?? "",
      salesperson_id: customer.salesperson?.id ?? "",
      billing_starts_on: customer.billing_starts_on ? customer.billing_starts_on.slice(0, 7) : "",
      notes: "",
    });
    backofficeApi.get("/api/superadmin/salespersons").then(({ data }) => setSalespersons(data)).catch(() => setSalespersons([]));
  }, [open, customer]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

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
      if (form.locked_price_monthly !== "") payload.locked_price_monthly = form.locked_price_monthly;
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
          <Field label="Precio pactado (GTQ)" hint="Vacío = precio del plan">
            <Input type="number" min="0" step="0.01" value={form.locked_price_monthly ?? ""} onChange={set("locked_price_monthly")} />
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
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open && customer) setForm({ period: thisMonth, amount_paid: customer.monthly_price || "", currency: "GTQ", notes: "" });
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
          <Field label="Moneda">
            <Select value={form.currency} onChange={set("currency")}><option value="GTQ">GTQ</option><option value="USD">USD</option></Select>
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
