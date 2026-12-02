"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Mail } from "lucide-react";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { CsvButton } from "@/components/backoffice/CsvButton";
import { Badge, Button, Card, Empty, Input, Loading, PageHeader, Select, Stat, Table, formatDateTime, number } from "@/components/backoffice/ui";

function EmailLogsContent() {
  const params = useSearchParams();
  const [filters, setFilters] = useState({
    q: params.get("q") || "", status: params.get("status") || "", organization_id: params.get("organization_id") || "",
    from: "", to: "",
  });
  const [orgs, setOrgs]   = useState([]);
  const [page, setPage]   = useState(1);
  const [d, setD]         = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    backofficeApi.get("/api/superadmin/customers").then(({ data }) => setOrgs(data.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      backofficeApi.get("/api/superadmin/email_logs", { params: { ...filters, page, per_page: 50 } })
        .then(({ data }) => { setD(data); setError(null); })
        .catch((e) => setError(apiError(e)));
    }, filters.q ? 300 : 0);
    return () => clearTimeout(t);
  }, [filters, page]);

  const set = (k) => (e) => { setPage(1); setFilters((f) => ({ ...f, [k]: e.target.value })); };
  const pg = d?.pagination;

  return (
    <>
      <PageHeader
        title="Correos enviados"
        subtitle="Cada correo que envió el sistema y si llegó al proveedor. Útil cuando un cliente dice “no me llegó”."
        actions={<CsvButton kind="email_logs" params={filters} />}
      />

      {d && (
        <div className="mb-4 grid grid-cols-3 gap-3 lg:w-2/3">
          <Stat label="Enviados (24 h)" value={number(d.summary.sent_24h)} />
          <Stat label="Fallidos (24 h)" value={number(d.summary.failed_24h)} tone={d.summary.failed_24h ? "bad" : undefined}
                hint={d.summary.failed_24h ? "Revisa el error de cada uno" : "Sin fallos"} />
          <Stat label="Fallidos (7 días)" value={number(d.summary.failed_7d)} />
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        <Input value={filters.q} onChange={set("q")} placeholder="Destinatario (correo)" className="w-56" aria-label="Destinatario" />
        <Select value={filters.status} onChange={set("status")} className="w-auto" aria-label="Estado">
          <option value="">Todos</option><option value="sent">Enviados</option><option value="failed">Fallidos</option>
        </Select>
        <Select value={filters.organization_id} onChange={set("organization_id")} className="w-auto max-w-56" aria-label="Cliente">
          <option value="">Todos los clientes</option>
          {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </Select>
        <Input type="date" value={filters.from} onChange={set("from")} className="w-auto" aria-label="Desde" />
        <Input type="date" value={filters.to} onChange={set("to")} className="w-auto" aria-label="Hasta" />
      </div>

      <Card padded={false}>
        {error ? <p className="p-5 text-sm text-[var(--bo-danger)]">{error}</p> : !d ? <Loading /> : (
          <Table
            rows={d.data}
            empty={<Empty icon={Mail} title="Sin correos">No hay correos con estos filtros. El historial empieza a registrarse desde esta versión.</Empty>}
            columns={[
              { key: "created_at", label: "Cuándo", render: (r) => <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(r.created_at)}</span> },
              { key: "to", label: "Para", render: (r) => (
                <Link href={`/backoffice/usuarios?q=${encodeURIComponent(r.to)}`} className="text-xs hover:underline">{r.to}</Link>
              ) },
              { key: "label", label: "Tipo", render: (r) => <div><p className="text-sm">{r.label}</p><p className="text-xs text-muted-foreground truncate max-w-72">{r.subject}</p></div> },
              { key: "organization", label: "Cliente", render: (r) => r.organization
                  ? <Link href={`/backoffice/clientes/${r.organization.id}`} className="text-xs hover:underline">{r.organization.name}</Link>
                  : <span className="text-xs text-muted-foreground">—</span> },
              { key: "status", label: "Estado", render: (r) => r.status === "sent"
                  ? <Badge color="var(--bo-success)">Enviado</Badge>
                  : <div><Badge color="var(--bo-danger)">Falló</Badge>{r.error && <p className="mt-1 max-w-72 break-words text-[11px] text-[var(--bo-danger)]">{r.error}</p>}</div> },
            ]}
          />
        )}
        {pg && pg.pages > 1 && (
          <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground">
            <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Página anterior"><ChevronLeft className="size-4" /></Button>
            <span className="tabular-nums">Página {pg.page} de {pg.pages}</span>
            <Button size="sm" variant="ghost" disabled={page >= pg.pages} onClick={() => setPage((p) => p + 1)} aria-label="Página siguiente"><ChevronRight className="size-4" /></Button>
          </div>
        )}
      </Card>
      <p className="mt-2 text-xs text-muted-foreground">
        “Enviado” significa que el proveedor de correo lo aceptó. Si aun así no llegó, que revise spam o confirme la dirección.
      </p>
    </>
  );
}

export default function EmailLogsPage() {
  return <Suspense fallback={<Loading />}><EmailLogsContent /></Suspense>;
}
