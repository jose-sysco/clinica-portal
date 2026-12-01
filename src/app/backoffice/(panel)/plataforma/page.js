"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertOctagon, CheckCircle2, CircleAlert, RotateCcw, ShieldAlert, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { Button, Card, Empty, Loading, PageHeader, Stat, Table, formatDateTime, number, timeAgo } from "@/components/backoffice/ui";
import { DailyBars } from "@/components/backoffice/charts";

const STATUS = {
  ok:   { label: "Operando",  color: "var(--bo-success)", Icon: CheckCircle2 },
  warn: { label: "Atención",  color: "var(--bo-warning)", Icon: CircleAlert },
  down: { label: "Caído",     color: "var(--bo-danger)",  Icon: XCircle },
};

const bytes = (b) => (b > 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`);

function TopList({ data, empty }) {
  const entries = Object.entries(data || {});
  if (!entries.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-1.5 text-sm">
      {entries.map(([k, n]) => (
        <li key={k} className="flex justify-between gap-3"><code className="truncate text-xs">{k || "—"}</code><span className="tabular-nums">{n}</span></li>
      ))}
    </ul>
  );
}

function EventList({ items, empty }) {
  if (!items?.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {items.map((e, i) => (
        <li key={i} className="text-sm">
          <p className="text-foreground">{e.actor || "—"}{e.organization && <span className="text-muted-foreground"> · {e.organization}</span>}</p>
          {e.reason && <p className="text-xs text-muted-foreground break-words">“{e.reason}”</p>}
          <p className="text-[11px] text-muted-foreground/80">{formatDateTime(e.at)}{e.ip && ` · ${e.ip}`}{e.action === "backoffice.login_failed" && " · fallido"}</p>
        </li>
      ))}
    </ul>
  );
}

export default function PlatformPage() {
  const [d, setD] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    backofficeApi.get("/api/superadmin/platform").then(({ data }) => setD(data)).catch((e) => setError(apiError(e)));
  }, []);
  useEffect(() => { load(); }, [load]);

  const jobAction = async (job, action) => {
    if (action === "discard" && !confirm(`¿Descartar el trabajo ${job.job_class}? No se volverá a ejecutar.`)) return;
    try {
      if (action === "retry") await backofficeApi.post(`/api/superadmin/platform/jobs/${job.id}/retry`);
      else await backofficeApi.delete(`/api/superadmin/platform/jobs/${job.id}`);
      toast.success(action === "retry" ? "Trabajo reenviado a la cola" : "Trabajo descartado");
      load();
    } catch (e) { toast.error(apiError(e)); }
  };

  if (error) return <p className="text-sm text-[var(--bo-danger)]">{error}</p>;
  if (!d) return <Loading />;

  const { services, jobs, security: sec, usage, data, deploy } = d;

  return (
    <>
      <PageHeader
        title="Plataforma"
        subtitle={`Rails ${deploy.rails} · Ruby ${deploy.ruby}${deploy.commit ? ` · commit ${deploy.commit}` : ""} · en línea desde ${timeAgo(deploy.booted_at).replace("hace ", "hace ")}`}
        actions={<Button onClick={load}><RotateCcw className="size-4" aria-hidden /> Actualizar</Button>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {services.map((s) => {
          const st = STATUS[s.status] || STATUS.warn;
          return (
            <div key={s.key} className="rounded-xl border border-border bg-card px-4 py-3.5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">{s.name}</p>
                <span className="flex items-center gap-1 text-xs" style={{ color: st.color }}><st.Icon className="size-3.5" aria-hidden />{st.label}</span>
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground break-words">{s.detail}</p>
            </div>
          );
        })}
      </div>

      <h2 className="mb-2 mt-7 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Uso</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Usuarios activos 24 h" value={number(usage.active_users_24h)} />
        <Stat label="Usuarios activos 7 días" value={number(usage.active_users_7d)} />
        <Stat label="Usuarios activos 30 días" value={number(usage.active_users_30d)} />
        <Stat label="Clínicas activas 7 días" value={number(usage.active_clinics_7d)} />
        <Stat label="Altas últimos 30 días" value={number(usage.signups_30d)} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Inicios de sesión" description="Últimos 7 días"><DailyBars data={sec.logins_7d} label="Inicios de sesión por día" /></Card>
        <Card title="Citas creadas" description="Últimos 7 días, todas las clínicas"><DailyBars data={usage.appointments_7d} label="Citas creadas por día" /></Card>
      </div>

      <h2 className="mb-2 mt-7 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Seguridad</h2>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Logins fallidos" description={`${number(sec.failed_logins_24h)} en las últimas 24 h`}>
          <DailyBars data={sec.failed_logins_7d} color="var(--bo-danger)" height={130} label="Logins fallidos por día" />
        </Card>
        <Card title="IPs con más fallos (24 h)"><TopList data={sec.failed_by_ip_24h} empty="Sin intentos fallidos." /></Card>
        <Card title="Correos más atacados (24 h)"><TopList data={sec.failed_by_email_24h} empty="Sin intentos fallidos." /></Card>
        <Card title="Sesiones de soporte recientes"><EventList items={sec.recent_impersonations} empty="Nadie ha entrado como cliente." /></Card>
        <Card title="Exportaciones de datos"><EventList items={sec.recent_exports} empty="No se han exportado datos." /></Card>
        <Card title="Accesos al backoffice">
          {sec.team_without_mfa.length > 0 && (
            <p className="mb-3 flex items-center gap-2 text-xs text-[var(--bo-warning)]"><ShieldAlert className="size-4" aria-hidden />Sin MFA: {sec.team_without_mfa.join(", ")}</p>
          )}
          <EventList items={sec.recent_backoffice_logins} empty="Sin accesos registrados." />
        </Card>
      </div>

      <h2 className="mb-2 mt-7 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Trabajos en segundo plano</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="En cola" value={number(jobs.pending)} />
        <Stat label="Programados" value={number(jobs.scheduled)} hint="Recordatorios, encuestas…" />
        <Stat label="Terminados 24 h" value={number(jobs.finished_24h)} />
        <Stat label="Fallidos" value={number(jobs.failed)} tone={jobs.failed ? "bad" : "good"} hint={jobs.failed ? "Revisa abajo" : "Sin fallos"} />
      </div>
      <Card className="mt-4" title="Fallos" description="Reintentar lo vuelve a poner en la cola; descartar lo elimina. Ambas acciones quedan en la auditoría." padded={false}>
        <Table
          rows={jobs.recent_failures}
          empty={<Empty icon={CheckCircle2} title="Sin fallos" />}
          columns={[
            { key: "job_class", label: "Trabajo", render: (r) => <span className="flex items-center gap-1.5"><AlertOctagon className="size-3.5 text-[var(--bo-danger)]" aria-hidden />{r.job_class}</span> },
            { key: "error", label: "Error", render: (r) => <span className="text-xs text-muted-foreground break-all">{r.exception && <strong>{r.exception}: </strong>}{r.error}</span> },
            { key: "created_at", label: "Cuándo", render: (r) => <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(r.created_at)}</span> },
            { key: "actions", label: "", render: (r) => (
              <div className="flex justify-end gap-1">
                <Button size="sm" onClick={() => jobAction(r, "retry")}><RotateCcw className="size-3.5" aria-hidden />Reintentar</Button>
                <Button size="sm" variant="ghost" onClick={() => jobAction(r, "discard")} aria-label="Descartar"><Trash2 className="size-3.5" /></Button>
              </div>
            ) },
          ]}
        />
      </Card>

      <h2 className="mb-2 mt-7 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Datos</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Stat label="Clínicas" value={number(data.organizations)} />
        <Stat label="Usuarios" value={number(data.users)} />
        <Stat label="Pacientes" value={number(data.patients)} />
        <Stat label="Citas" value={number(data.appointments)} />
        <Stat label="Expedientes" value={number(data.medical_records)} />
        <Stat label="Archivos" value={number(data.files)} hint={bytes(data.files_bytes)} />
      </div>
    </>
  );
}
