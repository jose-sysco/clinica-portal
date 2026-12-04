"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDownUp, Plus, Users } from "lucide-react";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { useBackofficeUser, can } from "@/components/backoffice/MeContext";
import {
  Button, Card, Empty, HealthBadge, Input, Loading, PageHeader, PlanBadge, Select, StatusBadge, Table,
  healthMeta, money, timeAgo,
} from "@/components/backoffice/ui";
import { CsvButton } from "@/components/backoffice/CsvButton";

const SORTS = {
  health:   { label: "Salud (peor primero)", fn: (a, b) => (a.health?.score ?? 0) - (b.health?.score ?? 0) },
  mrr:      { label: "Precio mensual",       fn: (a, b) => b.monthly_price - a.monthly_price },
  activity: { label: "Última actividad",     fn: (a, b) => new Date(b.health?.last_activity_at || 0) - new Date(a.health?.last_activity_at || 0) },
  newest:   { label: "Más recientes",        fn: (a, b) => new Date(b.created_at) - new Date(a.created_at) },
  name:     { label: "Nombre",               fn: (a, b) => a.name.localeCompare(b.name, "es") },
};

function CustomersContent() {
  const me = useBackofficeUser();
  const router = useRouter();
  const params = useSearchParams();
  const [rows, setRows]   = useState(null);
  const [error, setError] = useState(null);

  const [q, setQ]           = useState(params.get("q") || "");
  const [plan, setPlan]     = useState(params.get("plan") || "");
  const [status, setStatus] = useState(params.get("estado") || "");
  const [health, setHealth] = useState(params.get("salud") || "");
  const [unpaid, setUnpaid] = useState(params.get("sin_pago") === "1");
  const [sort, setSort]     = useState(params.get("orden") || "health");

  useEffect(() => {
    backofficeApi.get("/api/superadmin/customers").then(({ data }) => setRows(data.data)).catch((e) => setError(apiError(e)));
  }, []);

  // Mantiene los filtros en la URL (se pueden compartir/marcar)
  useEffect(() => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (plan) sp.set("plan", plan);
    if (status) sp.set("estado", status);
    if (health) sp.set("salud", health);
    if (unpaid) sp.set("sin_pago", "1");
    if (sort !== "health") sp.set("orden", sort);
    router.replace(`/backoffice/clientes${sp.size ? `?${sp}` : ""}`, { scroll: false });
  }, [q, plan, status, health, unpaid, sort, router]);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const needle = q.trim().toLowerCase();
    return rows
      .filter((r) => !needle || [r.name, r.email, r.slug, r.phone, r.city].some((v) => v?.toLowerCase().includes(needle)))
      .filter((r) => !plan || r.plan === plan)
      .filter((r) => !status || r.status === status)
      .filter((r) => !health || r.health?.level === health)
      .filter((r) => !unpaid || (r.plan !== "trial" && !r.paid_current_month))
      .sort(SORTS[sort].fn);
  }, [rows, q, plan, status, health, unpaid, sort]);

  const columns = [
    { key: "name", label: "Cliente", render: (r) => (
      <div className="min-w-0">
        <p className="truncate font-medium text-foreground">{r.name}</p>
        <p className="truncate text-xs text-muted-foreground">{r.email}</p>
      </div>
    ) },
    { key: "health", label: "Salud", render: (r) => <HealthBadge health={r.health} /> },
    { key: "plan", label: "Plan", render: (r) => <div className="flex items-center gap-1.5"><PlanBadge plan={r.plan} />{r.status !== "active" && <StatusBadge status={r.status} />}</div> },
    { key: "price", label: "Mensual", align: "right", render: (r) => (r.plan === "trial" ? <span className="text-muted-foreground">—</span> : money(r.billing_price ?? r.monthly_price, r.billing_currency)) },
    { key: "paid", label: "Pago del mes", render: (r) => r.plan === "trial"
        ? <span className="text-xs text-muted-foreground">{r.trial_days_remaining > 0 ? `Prueba · ${r.trial_days_remaining} d` : "Prueba vencida"}</span>
        : r.paid_current_month ? <span className="text-xs text-[var(--bo-success)]">Pagado</span> : <span className="text-xs text-[var(--bo-warning)]">Pendiente</span> },
    { key: "usage", label: "Citas 30 d", align: "right", render: (r) => r.health?.appointments_30d ?? 0 },
    { key: "activity", label: "Última actividad", render: (r) => <span className="text-xs text-muted-foreground">{timeAgo(r.health?.last_activity_at)}</span> },
    { key: "tasks", label: "", render: (r) => r.open_tasks ? <span className="rounded-full bg-primary/20 px-2 py-0.5 text-[11px]">{r.open_tasks} tarea{r.open_tasks > 1 ? "s" : ""}</span> : null },
  ];

  return (
    <>
      <PageHeader
        title="Clientes"
        subtitle={rows ? `${filtered.length} de ${rows.length} clínicas` : undefined}
        actions={<>
          <CsvButton kind="customers" />
          {can(me, "owner", "sales") && (
            <Link href="/backoffice/clientes/nuevo"><Button variant="primary"><Plus className="size-4" aria-hidden /> Nuevo cliente</Button></Link>
          )}
        </>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, correo, teléfono o ciudad" className="w-full sm:w-72" aria-label="Buscar" />
        <Select value={plan} onChange={(e) => setPlan(e.target.value)} className="w-auto" aria-label="Plan">
          <option value="">Todos los planes</option>
          <option value="trial">Prueba</option><option value="basic">Básico</option>
          <option value="professional">Profesional</option><option value="enterprise">Empresarial</option>
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-auto" aria-label="Estado">
          <option value="">Todos los estados</option>
          <option value="active">Activos</option><option value="suspended">Suspendidos</option><option value="inactive">Inactivos</option>
        </Select>
        <Select value={health} onChange={(e) => setHealth(e.target.value)} className="w-auto" aria-label="Salud">
          <option value="">Toda la salud</option>
          {["healthy", "attention", "risk"].map((k) => <option key={k} value={k}>{healthMeta(k).label}</option>)}
        </Select>
        <label className="flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-sm text-muted-foreground">
          <input type="checkbox" checked={unpaid} onChange={(e) => setUnpaid(e.target.checked)} className="accent-blue-500" />
          Sin pago este mes
        </label>
        <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          <ArrowDownUp className="size-3.5" aria-hidden />
          <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-auto" aria-label="Ordenar">
            {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
        </label>
      </div>

      <Card padded={false}>
        {error ? <p className="p-5 text-sm text-[var(--bo-danger)]">{error}</p>
          : !rows ? <Loading />
          : <Table columns={columns} rows={filtered} onRowClick={(r) => router.push(`/backoffice/clientes/${r.id}`)}
                   empty={<Empty icon={Users} title="Sin resultados">Prueba con otros filtros.</Empty>} />}
      </Card>
    </>
  );
}

export default function CustomersPage() {
  return <Suspense fallback={<Loading />}><CustomersContent /></Suspense>;
}
