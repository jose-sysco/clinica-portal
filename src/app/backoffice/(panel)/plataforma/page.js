"use client";

import { useEffect, useState } from "react";
import { AlertOctagon, CheckCircle2, ShieldAlert } from "lucide-react";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { Card, Empty, Loading, PageHeader, Stat, Table, formatDateTime, number } from "@/components/backoffice/ui";

export default function PlatformPage() {
  const [d, setD] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    backofficeApi.get("/api/superadmin/platform").then(({ data }) => setD(data)).catch((e) => setError(apiError(e)));
  }, []);

  if (error) return <p className="text-sm text-[var(--bo-danger)]">{error}</p>;
  if (!d) return <Loading />;

  const ips = Object.entries(d.security.failed_logins_by_ip_24h);

  return (
    <>
      <PageHeader title="Plataforma" subtitle={`Rails ${d.versions.rails} · Ruby ${d.versions.ruby}`} />

      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Uso</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Usuarios activos 24 h" value={number(d.usage.active_users_24h)} />
        <Stat label="Usuarios activos 7 días" value={number(d.usage.active_users_7d)} />
        <Stat label="Inicios de sesión 24 h" value={number(d.usage.logins_24h)} />
      </div>

      <h2 className="mb-2 mt-6 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Seguridad</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Logins fallidos 24 h" value={number(d.security.failed_logins_24h)} tone={d.security.failed_logins_24h > 50 ? "bad" : undefined} />
        <Stat label="Accesos al backoffice 7 días" value={number(d.security.backoffice_logins_7d)} />
        <Stat label="Sesiones de soporte 7 días" value={number(d.security.impersonations_7d)} />
        <Stat label="Exportaciones de datos 30 días" value={number(d.security.exports_30d)} tone={d.security.exports_30d ? "warn" : undefined} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Equipo sin verificación en dos pasos">
          {d.security.team_without_mfa.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-[var(--bo-success)]"><CheckCircle2 className="size-4" aria-hidden /> Todo el equipo tiene MFA activo.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {d.security.team_without_mfa.map((e) => (
                <li key={e} className="flex items-center gap-2 text-[var(--bo-warning)]"><ShieldAlert className="size-4" aria-hidden />{e}</li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="IPs con más logins fallidos (24 h)">
          {ips.length === 0 ? <p className="text-sm text-muted-foreground">Sin intentos fallidos.</p> : (
            <ul className="space-y-1.5 text-sm">
              {ips.map(([ip, n]) => (
                <li key={ip} className="flex justify-between"><code className="text-xs">{ip}</code><span className="tabular-nums">{n}</span></li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <h2 className="mb-2 mt-6 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Trabajos en segundo plano</h2>
      <div className="grid grid-cols-3 gap-3">
        <Stat label="En cola" value={number(d.jobs.pending)} />
        <Stat label="Programados" value={number(d.jobs.scheduled)} />
        <Stat label="Fallidos" value={number(d.jobs.failed)} tone={d.jobs.failed ? "bad" : "good"} hint={d.jobs.failed ? "Revisa los errores abajo" : "Sin fallos"} />
      </div>
      <Card className="mt-4" title="Fallos recientes" padded={false}>
        <Table
          rows={d.jobs.recent_failures}
          empty={<Empty icon={CheckCircle2} title="Sin fallos recientes" />}
          columns={[
            { key: "job_class", label: "Trabajo", render: (r) => <span className="flex items-center gap-1.5"><AlertOctagon className="size-3.5 text-[var(--bo-danger)]" aria-hidden />{r.job_class}</span> },
            { key: "error", label: "Error", render: (r) => <span className="text-xs text-muted-foreground break-all">{r.error}</span> },
            { key: "created_at", label: "Cuándo", render: (r) => <span className="text-xs text-muted-foreground whitespace-nowrap">{formatDateTime(r.created_at)}</span> },
          ]}
        />
      </Card>
    </>
  );
}
