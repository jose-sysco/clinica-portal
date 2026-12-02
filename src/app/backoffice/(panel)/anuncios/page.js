"use client";

import { useCallback, useEffect, useState } from "react";
import { Megaphone, Plus } from "lucide-react";
import { toast } from "sonner";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { can, useBackofficeUser } from "@/components/backoffice/MeContext";
import {
  Badge, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, PLAN_LABEL, Select, Table, Textarea, formatDateTime,
} from "@/components/backoffice/ui";

const LEVELS = {
  info:     { label: "Informativo", color: "var(--bo-info)" },
  warning:  { label: "Importante",  color: "var(--bo-warning)" },
  critical: { label: "Crítico",     color: "var(--bo-danger)" },
};
const STATES = {
  active:    { label: "Publicado",  color: "var(--bo-success)" },
  scheduled: { label: "Programado", color: "var(--bo-info)" },
  ended:     { label: "Finalizado", color: "#94a3b8" },
};

// <input type="datetime-local"> trabaja en hora local sin zona.
const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);

const EMPTY = { title: "", body: "", level: "info", starts_at: "", ends_at: "", dismissible: true, audience: "all", target_plans: [], organization_ids: [] };

function AnnouncementDialog({ open, onOpenChange, initial, orgs, onSaved }) {
  const [form, setForm]     = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(initial ? {
      ...initial,
      body: initial.body || "",
      starts_at: toLocalInput(initial.starts_at), ends_at: toLocalInput(initial.ends_at),
      audience: initial.organizations.length ? "orgs" : initial.target_plans.length ? "plans" : "all",
      organization_ids: initial.organizations.map((o) => o.id),
    } : { ...EMPTY, starts_at: toLocalInput(new Date().toISOString()) });
  }, [open, initial]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const toggle = (k, v) => setForm((f) => ({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      title: form.title, body: form.body, level: form.level, dismissible: form.dismissible,
      starts_at: fromLocalInput(form.starts_at), ends_at: fromLocalInput(form.ends_at),
      target_plans: form.audience === "plans" ? form.target_plans : [],
      organization_ids: form.audience === "orgs" ? form.organization_ids : [],
    };
    try {
      if (initial) await backofficeApi.patch(`/api/superadmin/announcements/${initial.id}`, payload);
      else await backofficeApi.post("/api/superadmin/announcements", payload);
      toast.success(initial ? "Aviso actualizado" : "Aviso guardado");
      onOpenChange(false);
      onSaved();
    } catch (err) {
      toast.error(err?.response?.data?.errors?.join(", ") || apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const invalidAudience = (form.audience === "plans" && !form.target_plans.length) || (form.audience === "orgs" && !form.organization_ids.length);

  return (
    <Modal open={open} onOpenChange={onOpenChange} width="max-w-2xl"
           title={initial ? "Editar aviso" : "Nuevo aviso"}
           description="Se muestra como una franja arriba del portal de las clínicas elegidas mientras esté vigente.">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Título"><Input value={form.title} onChange={set("title")} maxLength={140} required placeholder="Ej.: Mantenimiento programado el sábado 10 p. m." /></Field>
        <Field label="Detalle (opcional)"><Textarea value={form.body} onChange={set("body")} maxLength={2000} placeholder="Qué pasa, cuánto dura y qué deben hacer." /></Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Tipo">
            <Select value={form.level} onChange={set("level")}>
              {Object.entries(LEVELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </Select>
          </Field>
          <Field label="Desde"><Input type="datetime-local" value={form.starts_at} onChange={set("starts_at")} required /></Field>
          <Field label="Hasta (opcional)"><Input type="datetime-local" value={form.ends_at} onChange={set("ends_at")} /></Field>
        </div>
        <Field label="Para quién">
          <Select value={form.audience} onChange={set("audience")}>
            <option value="all">Todas las clínicas</option>
            <option value="plans">Clínicas de ciertos planes</option>
            <option value="orgs">Clínicas específicas</option>
          </Select>
        </Field>
        {form.audience === "plans" && (
          <div className="flex flex-wrap gap-3 text-sm">
            {Object.entries(PLAN_LABEL).map(([k, v]) => (
              <label key={k} className="flex items-center gap-1.5">
                <input type="checkbox" checked={form.target_plans.includes(k)} onChange={() => toggle("target_plans", k)} className="accent-blue-500" /> {v}
              </label>
            ))}
          </div>
        )}
        {form.audience === "orgs" && (
          <div className="max-h-40 overflow-y-auto rounded-lg border border-border p-2 text-sm">
            {orgs.map((o) => (
              <label key={o.id} className="flex items-center gap-1.5 py-0.5">
                <input type="checkbox" checked={form.organization_ids.includes(o.id)} onChange={() => toggle("organization_ids", o.id)} className="accent-blue-500" /> {o.name}
              </label>
            ))}
          </div>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.dismissible} onChange={set("dismissible")} className="accent-blue-500" />
          La clínica puede cerrarlo (si no, queda fijo hasta que termine)
        </label>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" variant="primary" loading={saving} disabled={!form.title.trim() || invalidAudience}>Guardar</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function AnnouncementsPage() {
  const me = useBackofficeUser();
  const [rows, setRows]   = useState(null);
  const [orgs, setOrgs]   = useState([]);
  const [editing, setEditing] = useState(null); // null | "new" | announcement

  const load = useCallback(() => {
    backofficeApi.get("/api/superadmin/announcements").then(({ data }) => setRows(data.data)).catch((e) => toast.error(apiError(e)));
  }, []);

  useEffect(() => {
    load();
    backofficeApi.get("/api/superadmin/customers").then(({ data }) => setOrgs(data.data)).catch(() => {});
  }, [load]);

  const finish = async (a) => {
    try {
      await backofficeApi.delete(`/api/superadmin/announcements/${a.id}`);
      toast.success(a.state === "scheduled" ? "Aviso eliminado" : "Aviso finalizado");
      load();
    } catch (err) { toast.error(apiError(err)); }
  };

  const editable = can(me, "owner", "support");
  const audience = (a) => a.organizations.length ? a.organizations.map((o) => o.name).join(", ")
    : a.target_plans.length ? `Planes: ${a.target_plans.map((p) => PLAN_LABEL[p]).join(", ")}` : "Todas las clínicas";

  return (
    <>
      <PageHeader
        title="Avisos a clínicas"
        subtitle="Mantenimientos, novedades o avisos importantes dentro del portal de las clínicas"
        actions={editable && <Button variant="primary" onClick={() => setEditing("new")}><Plus className="size-4" aria-hidden /> Nuevo aviso</Button>}
      />
      <Card padded={false}>
        {!rows ? <Loading /> : (
          <Table
            rows={rows}
            empty={<Empty icon={Megaphone} title="Sin avisos">Crea uno para avisar de un mantenimiento o una novedad.</Empty>}
            columns={[
              { key: "title", label: "Aviso", render: (a) => (
                <div className="max-w-md"><p>{a.title}</p>{a.body && <p className="text-xs text-muted-foreground line-clamp-2">{a.body}</p>}</div>
              ) },
              { key: "level", label: "Tipo", render: (a) => <Badge color={LEVELS[a.level].color}>{LEVELS[a.level].label}</Badge> },
              { key: "state", label: "Estado", render: (a) => <Badge color={STATES[a.state].color}>{STATES[a.state].label}</Badge> },
              { key: "audience", label: "Para", render: (a) => <span className="text-xs">{audience(a)}</span> },
              { key: "window", label: "Vigencia", render: (a) => (
                <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(a.starts_at)}<br />{a.ends_at ? `hasta ${formatDateTime(a.ends_at)}` : "sin fecha de fin"}</span>
              ) },
              { key: "actions", label: "", render: (a) => editable && a.state !== "ended" && (
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setEditing(a)}>Editar</Button>
                  <Button size="sm" variant="ghost" onClick={() => finish(a)}>{a.state === "scheduled" ? "Eliminar" : "Finalizar"}</Button>
                </div>
              ) },
            ]}
          />
        )}
      </Card>
      <AnnouncementDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} initial={editing === "new" ? null : editing}
                          orgs={orgs} onSaved={load} />
    </>
  );
}
