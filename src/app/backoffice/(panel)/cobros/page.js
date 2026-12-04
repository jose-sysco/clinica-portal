"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarRange, Receipt } from "lucide-react";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { Button, Card, Empty, Loading, PageHeader, PlanBadge, Select, Stat, Table, monthLabel, money } from "@/components/backoffice/ui";
import { cn } from "@/lib/utils";
import { CsvButton } from "@/components/backoffice/CsvButton";

const BUCKETS = [
  { key: "current", label: "Al día" },
  { key: "1_30",    label: "1–30 días" },
  { key: "31_60",   label: "31–60 días" },
  { key: "61_90",   label: "61–90 días" },
  { key: "90_plus", label: "Más de 90 días" },
];

export default function CollectionsPage() {
  const [months, setMonths] = useState(6);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [bucket, setBucket] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setData(null);
    backofficeApi.get("/api/superadmin/collections", { params: { months } }).then(({ data }) => setData(data)).catch((e) => setError(apiError(e)));
  }, [months]);

  if (error) return <p className="text-sm text-[var(--bo-danger)]">{error}</p>;

  const rows = data ? data.data.filter((r) => (bucket ? r.bucket === bucket : r.months_due > 0)) : [];

  return (
    <>
      <PageHeader
        title="Cobros"
        subtitle="Qué debe cada cliente de pago, mes a mes"
        actions={<>
          <Select value={months} onChange={(e) => setMonths(Number(e.target.value))} className="w-auto" aria-label="Meses">
            {[3, 6, 12].map((m) => <option key={m} value={m}>Últimos {m} meses</option>)}
          </Select>
          <CsvButton kind="payments" label="Pagos CSV" />
          <Link href="/backoffice/cobros/mensual"><Button><CalendarRange className="size-4" aria-hidden /> Registro mensual</Button></Link>
        </>}
      />
      {!data ? <Loading /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <Stat label="Saldo pendiente" value={money(data.total_due)} tone={data.total_due > 0 || data.total_due_usd > 0 ? "warn" : "good"}
                  hint={`${data.total_due_usd > 0 ? `+ ${money(data.total_due_usd, "USD")} · ` : ""}${data.data.filter((r) => r.months_due).length} clientes`} />
            {BUCKETS.map((b) => (
              <button key={b.key} onClick={() => setBucket(bucket === b.key ? "" : b.key)} className="text-left">
                <div className={cn("rounded-xl border bg-card px-4 py-3.5 transition-colors", bucket === b.key ? "border-primary" : "border-border hover:border-muted-foreground/40")}>
                  <p className="text-xs text-muted-foreground">{b.label}</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums">{data.aging[b.key]?.count || 0}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {money(data.aging[b.key]?.amount || 0)}
                    {data.aging[b.key]?.amount_usd > 0 && ` + ${money(data.aging[b.key].amount_usd, "USD")}`}
                  </p>
                </div>
              </button>
            ))}
          </div>

          <Card className="mt-4" padded={false} title={bucket ? BUCKETS.find((b) => b.key === bucket).label : "Clientes con saldo pendiente"}>
            <Table
              rows={rows}
              empty={<Empty icon={Receipt} title="Nada pendiente">No hay clientes en este grupo.</Empty>}
              columns={[
                { key: "name", label: "Cliente", render: (r) => <Link href={`/backoffice/clientes/${r.id}`} className="hover:underline">{r.name}</Link> },
                { key: "plan", label: "Plan", render: (r) => <PlanBadge plan={r.plan} /> },
                { key: "price", label: "Mensual", align: "right", render: (r) => money(r.monthly_price, r.currency) },
                { key: "months", label: "Meses", render: (r) => (
                  <div className="flex gap-1">
                    {r.months.map((m) => (
                      <span key={m.period} title={`${m.period}: ${m.paid ? `pagado ${money(m.paid, r.currency)}` : m.due ? "pendiente" : "no se cobra"}`}
                            className={cn("grid h-6 w-8 place-items-center rounded text-[10px] capitalize",
                              m.paid ? "bg-[var(--bo-success)]/15 text-[var(--bo-success)]" : m.due ? "bg-[var(--bo-danger)]/15 text-[var(--bo-danger)]" : "bg-muted text-muted-foreground/60")}>
                        {monthLabel(m.period)}
                      </span>
                    ))}
                  </div>
                ) },
                { key: "due", label: "Debe", align: "right", render: (r) => <span className={r.amount_due ? "text-[var(--bo-warning)]" : ""}>{money(r.amount_due, r.currency)}</span> },
                { key: "contact", label: "Contacto", render: (r) => <span className="text-xs text-muted-foreground">{r.phone || r.email}</span> },
              ]}
            />
          </Card>
          <p className="mt-3 text-xs text-muted-foreground">
        Verde: pagado · Rojo: pendiente · Gris: no se cobra (antes de su inicio de cobro, en prueba o después de una suspensión).
        El inicio de cobro de cada cliente se edita en su ficha → Licencia.
      </p>
        </>
      )}
    </>
  );
}
