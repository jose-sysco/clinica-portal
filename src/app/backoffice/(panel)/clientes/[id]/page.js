"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft, CalendarDays, Check, ClipboardList, CreditCard, Download, FileText, LogIn, Mail, MapPin, Phone,
  Pencil, Pin, Settings2, StickyNote, Trash2, UserCog,
} from "lucide-react";
import { toast } from "sonner";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { startImpersonation } from "@/lib/session";
import { can, useBackofficeUser } from "@/components/backoffice/MeContext";
import { ReasonDialog } from "@/components/backoffice/security";
import { FeaturesCard, LicenseDialog, OrganizationDialog, PaymentDialog } from "@/components/backoffice/customer-dialogs";
import { UserStatusChips, UserSupportDialog } from "@/components/backoffice/UserSupportDialog";
import { MonthlyBars } from "@/components/backoffice/charts";
import {
  Badge, Button, Card, Empty, HealthBadge, Input, Loading, PlanBadge, Select, StatusBadge, Table, Textarea,
  formatDate, formatDateTime, healthMeta, money, number, timeAgo,
} from "@/components/backoffice/ui";
import { cn } from "@/lib/utils";

const USAGE_TABS = [
  { key: "appointments",    label: "Citas" },
  { key: "medical_records", label: "Expedientes" },
  { key: "new_patients",    label: "Pacientes nuevos" },
  { key: "logins",          label: "Inicios de sesión" },
];

const TIMELINE_ICON = { signup: CalendarDays, license: Settings2, payment: CreditCard, audit: UserCog, note: StickyNote, task: ClipboardList };

const ROLE_ES = { admin: "Administrador", doctor: "Doctor", receptionist: "Recepción" };

function HealthCard({ health }) {
  const meta = healthMeta(health.level);
  const parts = [
    { key: "recency",  label: "Actividad reciente", max: 40, hint: health.breakdown.days_since_activity === null ? "Sin actividad registrada" : `Último uso ${timeAgo(health.last_activity_at)}` },
    { key: "usage",    label: "Uso del producto",   max: 30, hint: `${health.appointments_30d} citas en 30 días (antes ${health.appointments_prev_30d})` },
    { key: "adoption", label: "Adopción del equipo", max: 20, hint: `${health.active_users_30d} de ${health.users_total} usuarios activos` },
    { key: "billing",  label: "Pagos al día",       max: 10, hint: health.paid_current_month ? "Pago del mes registrado" : "Sin pago este mes" },
  ];
  return (
    <Card title="Salud del cliente">
      <div className="flex items-end gap-3">
        <p className="text-4xl font-semibold tabular-nums" style={{ color: meta.color }}>{health.score}</p>
        <div className="pb-1"><HealthBadge health={health} showScore={false} /><p className="text-xs text-muted-foreground mt-1">de 100 puntos</p></div>
      </div>
      <ul className="mt-5 space-y-3">
        {parts.map((p) => (
          <li key={p.key}>
            <div className="flex justify-between text-xs">
              <span className="text-foreground">{p.label}</span>
              <span className="tabular-nums text-muted-foreground">{health.breakdown[p.key]} / {p.max}</span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${(health.breakdown[p.key] / p.max) * 100}%` }} />
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">{p.hint}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Notes({ customer, onChange }) {
  const [body, setBody] = useState("");
  const [kind, setKind] = useState("note");
  const [dueOn, setDueOn] = useState("");
  const [saving, setSaving] = useState(false);

  const add = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await backofficeApi.post(`/api/superadmin/customers/${customer.id}/notes`, { body, kind, due_on: kind === "task" ? dueOn || null : null });
      setBody(""); setDueOn("");
      onChange();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const update = async (note, attrs) => {
    try {
      await backofficeApi.patch(`/api/superadmin/customers/${customer.id}/notes/${note.id}`, attrs);
      onChange();
    } catch (err) { toast.error(apiError(err)); }
  };

  const remove = async (note) => {
    if (!confirm("¿Eliminar esta nota?")) return;
    try {
      await backofficeApi.delete(`/api/superadmin/customers/${customer.id}/notes/${note.id}`);
      onChange();
    } catch (err) { toast.error(apiError(err)); }
  };

  return (
    <Card title="Notas y tareas" description="Internas del equipo: el cliente no las ve">
      <form onSubmit={add} className="space-y-2">
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Ej.: Llamar el lunes para ofrecer el plan Profesional" className="min-h-16" />
        <div className="flex flex-wrap items-center gap-2">
          <Select value={kind} onChange={(e) => setKind(e.target.value)} className="w-auto" aria-label="Tipo">
            <option value="note">Nota</option><option value="task">Tarea</option>
          </Select>
          {kind === "task" && <Input type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} className="w-auto" aria-label="Fecha límite" />}
          <Button type="submit" variant="primary" size="sm" className="ml-auto" loading={saving} disabled={!body.trim()}>Agregar</Button>
        </div>
      </form>
      <ul className="mt-4 space-y-2">
        {customer.notes.length === 0 && <li className="text-xs text-muted-foreground">Sin notas todavía.</li>}
        {customer.notes.map((n) => (
          <li key={n.id} className={cn("group rounded-lg border border-border px-3 py-2.5", n.completed_at && "opacity-60")}>
            <div className="flex items-start gap-2">
              {n.kind === "task" ? (
                <button onClick={() => update(n, { completed: !n.completed_at })} aria-label={n.completed_at ? "Reabrir tarea" : "Completar tarea"}
                        className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded border", n.completed_at ? "border-[var(--bo-success)] bg-[var(--bo-success)]/20" : "border-muted-foreground/50")}>
                  {n.completed_at && <Check className="size-3 text-[var(--bo-success)]" />}
                </button>
              ) : <StickyNote className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />}
              <div className="min-w-0 flex-1">
                <p className={cn("text-sm whitespace-pre-wrap text-foreground", n.completed_at && "line-through")}>{n.body}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {n.author} · {timeAgo(n.created_at)}{n.due_on && ` · para ${formatDate(n.due_on, { day: "numeric", month: "short" })}`}
                </p>
              </div>
              <div className="flex shrink-0 gap-0.5 opacity-60 group-hover:opacity-100">
                <button onClick={() => update(n, { pinned: !n.pinned })} aria-label="Fijar" className={cn("rounded p-1 hover:bg-accent", n.pinned && "text-primary")}><Pin className="size-3.5" /></button>
                <button onClick={() => remove(n)} aria-label="Eliminar" className="rounded p-1 hover:bg-accent hover:text-[var(--bo-danger)]"><Trash2 className="size-3.5" /></button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function CustomerDetail() {
  const { id } = useParams();
  const me = useBackofficeUser();
  const [c, setC] = useState(null);
  const [error, setError] = useState(null);
  const [usageTab, setUsageTab] = useState("appointments");
  const [dialog, setDialog] = useState(null); // license | payment | impersonate | export | organization
  const [supportUser, setSupportUser] = useState(null);

  const load = useCallback(() => {
    backofficeApi.get(`/api/superadmin/customers/${id}`).then(({ data }) => setC(data)).catch((e) => setError(apiError(e)));
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const impersonate = async (reason) => {
    try {
      const { data } = await backofficeApi.post(`/api/superadmin/organizations/${id}/impersonate`, { reason });
      startImpersonation(data, `/backoffice/clientes/${id}`);
    } catch (err) {
      toast.error(apiError(err, "No se pudo abrir la sesión de soporte"));
    }
  };

  const exportBackup = async (reason) => {
    try {
      const res = await backofficeApi.post(`/api/superadmin/organizations/${id}/export_backup`, { reason }, { responseType: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(res.data);
      a.download = `respaldo_${c.slug}_${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      setDialog(null);
      toast.success("Respaldo descargado. La exportación quedó registrada.");
      load();
    } catch (err) {
      // Las respuestas de error llegan como blob
      let msg = "No se pudo exportar";
      try { msg = JSON.parse(await err.response.data.text()).error || msg; } catch { /* sin detalle */ }
      toast.error(msg);
    }
  };

  if (error) return <p className="text-sm text-[var(--bo-danger)]">{error}</p>;
  if (!c) return <Loading />;

  const t = c.totals;

  return (
    <>
      <Link href="/backoffice/clientes" className="mb-4 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" aria-hidden /> Clientes
      </Link>

      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{c.name}</h1>
            <PlanBadge plan={c.plan} /><StatusBadge status={c.status} /><HealthBadge health={c.health} />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><Mail className="size-3.5" aria-hidden />{c.email}</span>
            {c.phone && <span className="flex items-center gap-1"><Phone className="size-3.5" aria-hidden />{c.phone}</span>}
            {c.city && <span className="flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{c.city}{c.country && `, ${c.country}`}</span>}
            <span>Cliente desde {formatDate(c.created_at)}</span>
            {c.salesperson && <span>Vendedor: {c.salesperson.name}</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {can(me, "owner", "support") && (
            <Button onClick={() => setDialog("organization")}><Pencil className="size-4" aria-hidden /> Editar datos</Button>
          )}
          {can(me, "owner", "support") && (
            <Button variant="warning" onClick={() => setDialog("impersonate")}><LogIn className="size-4" aria-hidden /> Entrar como cliente</Button>
          )}
          {can(me, "owner", "finance") && (
            <Button onClick={() => setDialog("payment")}><CreditCard className="size-4" aria-hidden /> Registrar pago</Button>
          )}
          {can(me, "owner", "finance", "sales") && (
            <Button onClick={() => setDialog("license")}><Settings2 className="size-4" aria-hidden /> Licencia</Button>
          )}
          {can(me, "owner") && (
            <Button variant="ghost" onClick={() => setDialog("export")}><Download className="size-4" aria-hidden /> Exportar datos</Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-border bg-card px-4 py-3.5">
          <p className="text-xs text-muted-foreground">Precio mensual</p>
          <p className="mt-1 text-xl font-semibold tabular-nums">{c.plan === "trial" ? "Prueba" : money(c.billing_price ?? c.monthly_price, c.billing_currency)}</p>
          <p className="text-xs text-muted-foreground">
            {c.plan === "trial"
              ? `${c.trial_days_remaining} días restantes`
              : `${c.has_custom_price ? "Pactado" : "Del plan"}${c.billing_starts_on ? ` · cobro desde ${formatDate(c.billing_starts_on, { month: "short", year: "numeric" })}` : ""}`}
          </p>
        </div>
        {[
          ["Doctores", t.doctors, t.max_doctors], ["Pacientes", t.patients, t.max_patients],
          ["Citas", t.appointments], ["Expedientes", t.medical_records],
        ].map(([label, v, max]) => (
          <div key={label} className="rounded-xl border border-border bg-card px-4 py-3.5">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{number(v)}</p>
            <p className="text-xs text-muted-foreground">{max === undefined ? "Total histórico" : max === null ? "Sin límite" : `de ${number(max)} permitidos`}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Uso del sistema" description="Últimos 12 meses" className="lg:col-span-2"
              action={
                <div className="flex gap-1" role="tablist">
                  {USAGE_TABS.map((tab) => (
                    <button key={tab.key} role="tab" aria-selected={usageTab === tab.key} onClick={() => setUsageTab(tab.key)}
                            className={cn("rounded-md px-2 py-1 text-xs", usageTab === tab.key ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground")}>
                      {tab.label}
                    </button>
                  ))}
                </div>
              }>
          <MonthlyBars data={c.usage} dataKey={usageTab} label={`${USAGE_TABS.find((x) => x.key === usageTab).label} por mes`} />
        </Card>
        <HealthCard health={c.health} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title="Usuarios de la clínica" padded={false}
                description={can(me, "owner", "support") ? "Haz clic en un usuario para ayudarlo (contraseña, verificación, bloqueo, rol)" : undefined}
                action={can(me, "owner", "support") && (
                  <Link href={`/backoffice/correos?organization_id=${c.id}`} className="text-xs text-primary hover:underline">Correos enviados →</Link>
                )}>
            <Table
              rows={c.users}
              onRowClick={can(me, "owner", "support") ? (u) => setSupportUser(u.id) : undefined}
              columns={[
                { key: "full_name", label: "Nombre", render: (u) => <div><p className="text-foreground">{u.full_name}</p><p className="text-xs text-muted-foreground">{u.email}</p></div> },
                { key: "role", label: "Rol", render: (u) => ROLE_ES[u.role] || u.role },
                { key: "status", label: "Estado", render: (u) => <UserStatusChips user={u} /> },
                { key: "last_seen_at", label: "Último uso", render: (u) => <span className="text-xs text-muted-foreground">{timeAgo(u.last_seen_at || u.last_login_at)}</span> },
              ]}
              empty={<Empty title="Sin usuarios" />}
            />
          </Card>

          <Card title="Historial" description="Alta, licencia, pagos, acciones del equipo y notas">
            <ol className="relative space-y-4 border-l border-border pl-5">
              {c.timeline.map((e, i) => {
                const Icon = TIMELINE_ICON[e.type] || FileText;
                return (
                  <li key={i} className="relative">
                    <span className="absolute -left-[29px] grid size-6 place-items-center rounded-full border border-border bg-card">
                      <Icon className="size-3 text-muted-foreground" aria-hidden />
                    </span>
                    <p className="text-sm text-foreground">{e.title}</p>
                    {e.detail && <p className="text-xs text-muted-foreground break-words">{e.detail}</p>}
                    <p className="text-[11px] text-muted-foreground/80">{formatDateTime(e.at)}{e.actor && ` · ${e.actor}`}</p>
                  </li>
                );
              })}
            </ol>
          </Card>
        </div>

        <div className="space-y-4">
          <Notes customer={c} onChange={load} />

          <FeaturesCard customer={c} canEdit={can(me, "owner", "sales")} onSaved={load} />

          <Card title="Pagos" description={`Total cobrado ${money(c.billing.total_paid, c.billing.billing_currency)}`}>
            {c.billing.records.length === 0 ? <p className="text-xs text-muted-foreground">Sin pagos registrados.</p> : (
              <ul className="space-y-2 text-sm">
                {c.billing.records.slice(0, 8).map((r) => (
                  <li key={r.id} className="flex items-center justify-between">
                    <span className="text-muted-foreground">{formatDate(`${r.period}-01`, { month: "long", year: "numeric" })}</span>
                    <span className="tabular-nums">{money(r.amount_paid, r.currency)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Inicios de sesión recientes">
            {c.logins.length === 0 ? <p className="text-xs text-muted-foreground">Sin registros todavía.</p> : (
              <ul className="space-y-2 text-xs">
                {c.logins.slice(0, 8).map((l, i) => (
                  <li key={i} className="flex items-center justify-between gap-2">
                    <span className="truncate text-foreground">{l.email}</span>
                    <span className={cn("shrink-0", l.success ? "text-muted-foreground" : "text-[var(--bo-danger)]")}>
                      {l.success ? timeAgo(l.created_at) : "Falló"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <LicenseDialog open={dialog === "license"} onOpenChange={(o) => setDialog(o ? "license" : null)} customer={c} onSaved={load} />
      <OrganizationDialog open={dialog === "organization"} onOpenChange={(o) => setDialog(o ? "organization" : null)} customer={c} onSaved={load} />
      <UserSupportDialog userId={supportUser} open={!!supportUser} onOpenChange={(o) => !o && setSupportUser(null)} onChanged={load} />
      <PaymentDialog open={dialog === "payment"} onOpenChange={(o) => setDialog(o ? "payment" : null)} customer={c} onSaved={load} />
      <ReasonDialog
        open={dialog === "impersonate"} onOpenChange={(o) => setDialog(o ? "impersonate" : null)}
        title={`Entrar como ${c.name}`}
        description="Abrirás el portal como el administrador de la clínica durante 30 minutos. Verá un aviso de soporte y todo lo que modifiques queda registrado."
        confirmLabel="Entrar" tone="warning" onConfirm={impersonate}
      />
      <ReasonDialog
        open={dialog === "export"} onOpenChange={(o) => setDialog(o ? "export" : null)}
        title="Exportar datos clínicos"
        description="Descarga pacientes, citas y expedientes de la clínica (datos de salud). Hazlo sólo por solicitud formal del cliente."
        confirmLabel="Exportar" tone="danger" onConfirm={exportBackup}
      />
    </>
  );
}
