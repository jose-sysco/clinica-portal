"use client";

import { useEffect, useState } from "react";
import { ScrollText } from "lucide-react";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { Badge, Button, Card, Empty, Input, Loading, PageHeader, Select, Table, formatDateTime } from "@/components/backoffice/ui";

const EVENTS = {
  "": "Todos los eventos",
  "impersonate": "Sesiones de soporte",
  "organization.export_backup": "Exportaciones de datos",
  "backoffice.login": "Accesos al backoffice",
  "backoffice.mfa": "Verificación en dos pasos",
  "backoffice.organizations": "Cambios de licencia / clientes",
  "backoffice.billing": "Pagos",
  "backoffice.users": "Equipo",
};

const LABELS = {
  "impersonate.start": "Entró como cliente",
  "impersonate.write": "Modificó datos como cliente",
  "impersonate.end": "Salió de la sesión de soporte",
  "organization.export_backup": "Exportó datos clínicos",
  "backoffice.login": "Inició sesión",
  "backoffice.login_failed": "Login fallido",
  "backoffice.mfa_failed": "Código MFA incorrecto",
  "backoffice.mfa_enabled": "Activó MFA",
  "backoffice.mfa_backup_code_used": "Usó código de respaldo",
  "backoffice.step_up_failed": "Reconfirmación fallida",
  "backoffice.refresh_reuse_detected": "Reuso de sesión detectado",
};

const SENSITIVE = /export|impersonate\.start|failed|reuse|backup_code/;

export default function AuditPage() {
  const [filters, setFilters] = useState({ event: "", from: "", to: "" });
  const [page, setPage] = useState(1);
  const [d, setD] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    backofficeApi.get("/api/superadmin/audit_logs", { params: { ...filters, page } })
      .then(({ data }) => setD(data)).catch((e) => setError(apiError(e)));
  }, [filters, page]);

  const set = (k) => (e) => { setPage(1); setFilters((f) => ({ ...f, [k]: e.target.value })); };

  return (
    <>
      <PageHeader title="Auditoría" subtitle="Registro inmutable de las acciones sensibles del equipo" />
      <div className="mb-4 flex flex-wrap gap-2">
        <Select value={filters.event} onChange={set("event")} className="w-auto" aria-label="Evento">
          {Object.entries(EVENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Input type="date" value={filters.from} onChange={set("from")} className="w-auto" aria-label="Desde" />
        <Input type="date" value={filters.to} onChange={set("to")} className="w-auto" aria-label="Hasta" />
      </div>
      <Card padded={false}>
        {error ? <p className="p-5 text-sm text-[var(--bo-danger)]">{error}</p> : !d ? <Loading /> : (
          <Table
            rows={d.data}
            empty={<Empty icon={ScrollText} title="Sin eventos" />}
            columns={[
              { key: "created_at", label: "Cuándo", render: (r) => <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(r.created_at)}</span> },
              { key: "action", label: "Evento", render: (r) => SENSITIVE.test(r.action)
                  ? <Badge color="var(--bo-warning)">{LABELS[r.action] || r.action}</Badge>
                  : <span className="text-sm">{LABELS[r.action] || r.action.replace("backoffice.", "")}</span> },
              { key: "actor_email", label: "Quién", render: (r) => <span className="text-xs">{r.actor_email || "—"}</span> },
              { key: "organization_name", label: "Cliente", render: (r) => <span className="text-xs">{r.organization_name || "—"}</span> },
              { key: "reason", label: "Motivo / detalle", render: (r) => (
                <span className="text-xs text-muted-foreground break-words">
                  {r.reason || (r.metadata?.path ? `${r.metadata.method} ${r.metadata.path}` : "")}
                </span>
              ) },
              { key: "ip", label: "IP", render: (r) => <code className="text-[11px] text-muted-foreground">{r.ip}</code> },
            ]}
          />
        )}
      </Card>
      {d?.pagination && d.pagination.pages > 1 && (
        <div className="mt-3 flex items-center justify-end gap-2 text-xs text-muted-foreground">
          <Button size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
          Página {page} de {d.pagination.pages}
          <Button size="sm" disabled={page >= d.pagination.pages} onClick={() => setPage((p) => p + 1)}>Siguiente</Button>
        </div>
      )}
    </>
  );
}
