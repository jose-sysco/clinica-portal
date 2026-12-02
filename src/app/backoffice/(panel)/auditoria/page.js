"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ScrollText } from "lucide-react";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { CsvButton } from "@/components/backoffice/CsvButton";
import { Badge, Button, Card, Empty, Input, Loading, PageHeader, Select, Table, formatDateTime, number } from "@/components/backoffice/ui";

const EVENTS = {
  "": "Todos los eventos",
  "impersonate": "Sesiones de soporte",
  "organization.export_backup": "Exportaciones de datos",
  "backoffice.login": "Accesos al backoffice",
  "backoffice.mfa": "Verificación en dos pasos",
  "backoffice.organizations": "Cambios de licencia / clientes",
  "backoffice.plan_configurations": "Cambios en planes",
  "backoffice.billing": "Pagos",
  "backoffice.notes": "Notas y tareas",
  "backoffice.support_users": "Soporte de usuarios",
  "backoffice.announcements": "Avisos",
  "backoffice.export_csv": "Exportaciones CSV",
  "backoffice.salesperson": "Vendedores y comisiones",
  "backoffice.users": "Equipo",
  "backoffice.platform": "Acciones de plataforma",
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
  "backoffice.mfa_backup_codes_regenerated": "Generó códigos de respaldo",
  "backoffice.step_up_failed": "Reconfirmación fallida",
  "backoffice.refresh_reuse_detected": "Reuso de sesión detectado",
  "backoffice.organizations.update_license": "Cambió la licencia",
  "backoffice.organizations.create": "Creó un cliente",
  "backoffice.organizations.update": "Editó datos del cliente",
  "backoffice.organizations.update_features": "Cambió funciones del cliente",
  "backoffice.support_users.update": "Editó un usuario de clínica",
  "backoffice.support_users.resend_verification": "Reenvió verificación de correo",
  "backoffice.support_users.verify_email": "Marcó correo como verificado",
  "backoffice.support_users.send_password_reset": "Envió enlace de contraseña",
  "backoffice.support_users.unlock": "Desbloqueó login",
  "backoffice.support_users.sign_out_all": "Cerró sesiones de un usuario",
  "backoffice.announcements.create": "Publicó un aviso",
  "backoffice.announcements.update": "Editó un aviso",
  "backoffice.announcements.destroy": "Finalizó un aviso",
  "backoffice.export_csv": "Exportó CSV",
  "backoffice.plan_configurations.update": "Modificó un plan",
  "backoffice.billing.create": "Registró un pago",
  "backoffice.billing.destroy": "Eliminó un pago",
  "backoffice.users.create": "Agregó a un miembro del equipo",
  "backoffice.users.update": "Editó a un miembro del equipo",
  "backoffice.users.change_password": "Cambió una contraseña del equipo",
  "backoffice.users.reset_mfa": "Reinició el MFA de un miembro",
  "backoffice.platform.retry_job": "Reintentó un trabajo",
  "backoffice.platform.discard_job": "Descartó un trabajo",
  "backoffice.notes.create": "Agregó una nota",
  "backoffice.notes.update": "Editó una nota",
  "backoffice.notes.destroy": "Eliminó una nota",
  "backoffice.salespersons.create": "Agregó un vendedor",
  "backoffice.salespersons.update": "Editó un vendedor",
  "backoffice.salespersons.destroy": "Desactivó un vendedor",
  "backoffice.salesperson_payments.create": "Registró una comisión",
  "backoffice.salesperson_payments.update": "Actualizó una comisión",
  "backoffice.salesperson_payments.destroy": "Eliminó una comisión",
};

// Para eventos sin traducción: "backoffice.algo.accion" → "Algo · accion" (nunca la ruta cruda).
const labelFor = (action) =>
  LABELS[action] || action.replace(/^backoffice\./, "").replace(/[._]/g, " ").replace(/^./, (c) => c.toUpperCase());

const detailFor = (r) => r.reason || r.metadata?.summary || "";

const SENSITIVE = /export|impersonate\.start|failed|reuse|backup_code|reset_mfa|change_password|discard|send_password_reset|unlock|sign_out_all|verify_email|update_features/;

export default function AuditPage() {
  const [filters, setFilters] = useState({ event: "", from: "", to: "", actor: "", organization_id: "" });
  const [page, setPage]       = useState(1);
  const [perPage, setPerPage] = useState(50);
  const [orgs, setOrgs]       = useState([]);
  const [d, setD]             = useState(null);
  const [error, setError]     = useState(null);

  useEffect(() => {
    backofficeApi.get("/api/superadmin/customers").then(({ data }) => setOrgs(data.data)).catch(() => {});
  }, []);

  useEffect(() => {
    // Pequeña espera al escribir en "Persona" para no consultar en cada tecla
    const t = setTimeout(() => {
      backofficeApi.get("/api/superadmin/audit_logs", { params: { ...filters, page, per_page: perPage } })
        .then(({ data }) => { setD(data); setError(null); })
        .catch((e) => setError(apiError(e)));
    }, filters.actor ? 300 : 0);
    return () => clearTimeout(t);
  }, [filters, page, perPage]);

  const set = (k) => (e) => { setPage(1); setFilters((f) => ({ ...f, [k]: e.target.value })); };
  const pg = d?.pagination;

  return (
    <>
      <PageHeader title="Auditoría" subtitle="Registro inmutable de las acciones sensibles del equipo"
                  actions={<CsvButton kind="audit_logs" params={filters} />} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Select value={filters.event} onChange={set("event")} className="w-auto" aria-label="Evento">
          {Object.entries(EVENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Select value={filters.organization_id} onChange={set("organization_id")} className="w-auto max-w-56" aria-label="Cliente">
          <option value="">Todos los clientes</option>
          {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </Select>
        <Input value={filters.actor} onChange={set("actor")} placeholder="Persona (correo)" className="w-48" aria-label="Persona" />
        <Input type="date" value={filters.from} onChange={set("from")} className="w-auto" aria-label="Desde" />
        <Input type="date" value={filters.to} onChange={set("to")} className="w-auto" aria-label="Hasta" />
      </div>

      <Card padded={false}>
        {error ? <p className="p-5 text-sm text-[var(--bo-danger)]">{error}</p> : !d ? <Loading /> : (
          <Table
            rows={d.data}
            empty={<Empty icon={ScrollText} title="Sin eventos">No hay eventos con estos filtros.</Empty>}
            columns={[
              { key: "created_at", label: "Cuándo", render: (r) => <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(r.created_at)}</span> },
              { key: "action", label: "Evento", render: (r) => SENSITIVE.test(r.action)
                  ? <Badge color="var(--bo-warning)">{labelFor(r.action)}</Badge>
                  : <span className="text-sm">{labelFor(r.action)}</span> },
              { key: "actor_email", label: "Quién", render: (r) => <span className="text-xs">{r.actor_email || "—"}</span> },
              { key: "organization_name", label: "Cliente", render: (r) => <span className="text-xs">{r.organization_name || "—"}</span> },
              { key: "reason", label: "Motivo / detalle", render: (r) => (
                <span className="text-xs text-muted-foreground break-words"
                      title={r.metadata?.path ? `${r.metadata.method} ${r.metadata.path}` : undefined}>
                  {r.reason && r.metadata?.summary ? <>{r.reason}<br />{r.metadata.summary}</> : detailFor(r) || "—"}
                </span>
              ) },
              { key: "ip", label: "IP", render: (r) => <code className="text-[11px] text-muted-foreground">{r.ip}</code> },
            ]}
          />
        )}

        {pg && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground">
            <span>
              {pg.count === 0 ? "Sin resultados" : <>Mostrando <strong className="text-foreground">{number(pg.from)}–{number(pg.to)}</strong> de <strong className="text-foreground">{number(pg.count)}</strong> eventos</>}
            </span>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5">
                Por página
                <Select value={perPage} onChange={(e) => { setPage(1); setPerPage(Number(e.target.value)); }} className="h-8 w-auto py-0" aria-label="Eventos por página">
                  {[25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
                </Select>
              </label>
              <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(1)} aria-label="Primera página"><ChevronsLeft className="size-4" /></Button>
              <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Página anterior"><ChevronLeft className="size-4" /></Button>
              <span className="tabular-nums">Página {pg.page} de {Math.max(pg.pages, 1)}</span>
              <Button size="sm" variant="ghost" disabled={page >= pg.pages} onClick={() => setPage((p) => p + 1)} aria-label="Página siguiente"><ChevronRight className="size-4" /></Button>
              <Button size="sm" variant="ghost" disabled={page >= pg.pages} onClick={() => setPage(pg.pages)} aria-label="Última página"><ChevronsRight className="size-4" /></Button>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}
