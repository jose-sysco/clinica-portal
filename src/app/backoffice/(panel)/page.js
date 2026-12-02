"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CalendarClock, CheckCircle2, ClipboardList, Moon, ShieldAlert, Wallet } from "lucide-react";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import {
  Card, Empty, Loading, PageHeader, PlanBadge, PLAN_LABEL, Stat, formatDate, healthMeta, money, number, pct, timeAgo,
} from "@/components/backoffice/ui";
import { MonthlyBars, SegmentedBar } from "@/components/backoffice/charts";
import { cn } from "@/lib/utils";

const QUEUES = [
  { key: "trials_expiring", label: "Pruebas por vencer", icon: CalendarClock,
    detail: (r) => `Vence ${formatDate(r.trial_ends_at, { day: "numeric", month: "short" })}`,
    empty: "Ninguna prueba vence en los próximos 7 días." },
  { key: "unpaid", label: "Sin pago este mes", icon: Wallet,
    detail: (r) => money(r.amount), empty: "Todos los clientes de pago registraron su pago del mes." },
  { key: "at_risk", label: "En riesgo", icon: ShieldAlert,
    detail: (r) => `Salud ${r.health} · ${timeAgo(r.last_activity_at)}`, empty: "Ningún cliente de pago en riesgo." },
  { key: "inactive_paying", label: "Pagan pero no usan", icon: Moon,
    detail: (r) => `Última actividad ${timeAgo(r.last_activity_at)}`, empty: "Todos los clientes de pago usaron el sistema en los últimos 14 días." },
  { key: "tasks_due", label: "Tareas", icon: ClipboardList,
    detail: (r) => (r.due_on ? `Para ${formatDate(r.due_on, { day: "numeric", month: "short" })}` : "Sin fecha"), empty: "No hay tareas pendientes." },
];

export default function BackofficeHome() {
  const [data, setData]   = useState(null);
  const [error, setError] = useState(null);
  const [queue, setQueue] = useState("trials_expiring");

  useEffect(() => {
    backofficeApi.get("/api/superadmin/overview").then(({ data }) => setData(data)).catch((e) => setError(apiError(e)));
  }, []);

  if (error) return <p className="text-sm text-[var(--bo-danger)]">{error}</p>;
  if (!data) return <Loading />;

  const { kpis, mrr_movements: mv, series, plan_mix: planMix, health_mix: healthMix, action_queue: aq } = data;
  const activeQueue = QUEUES.find((q) => q.key === queue);
  const rows = aq[queue] || [];
  const totalPlanMrr = Object.values(planMix).reduce((s, p) => s + p.mrr, 0) || 1;

  return (
    <>
      <PageHeader
        title="Inicio"
        subtitle={`Actualizado ${new Date(data.generated_at).toLocaleTimeString("es-GT", { hour: "2-digit", minute: "2-digit" })}`}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Ingreso mensual recurrente (MRR)" value={money(kpis.mrr)} hint={`${money(kpis.arr)} al año`} />
        <Stat label="Clientes de pago" value={number(kpis.paying_customers)} hint={`Ticket promedio ${money(kpis.arpa)}`} />
        <Stat
          label="Cobrado este mes"
          value={money(kpis.collected_month)}
          hint={kpis.collection_rate === null ? "Sin cobros esperados" : `${pct(kpis.collection_rate)} de ${money(kpis.expected_month)}`}
          tone={kpis.collection_rate >= 90 ? "good" : kpis.collection_rate >= 60 ? "warn" : "bad"}
        />
        <Stat
          label="Pruebas activas"
          value={number(kpis.trials_active)}
          hint={kpis.trial_conversion_90d === null ? "Conversión: sin datos aún" : `Conversión 90 días: ${pct(kpis.trial_conversion_90d)}`}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Cobrado por mes" description="Pagos registrados, últimos 12 meses" className="lg:col-span-2">
          <MonthlyBars data={series} dataKey="collected" format={(v) => money(v)} label="Cobrado por mes, últimos 12 meses" />
        </Card>

        <Card title="Movimientos del MRR este mes" description="Estimado a partir de los cambios de licencia">
          <ul className="space-y-3 text-sm">
            {[
              ["Clientes nuevos", mv.new, true], ["Mejoras de plan", mv.expansion, true],
              ["Bajas de plan", -mv.contraction, false], ["Cancelaciones", -mv.churn, false],
            ].map(([label, value, up]) => (
              <li key={label} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-muted-foreground">
                  {up ? <ArrowUpRight className="size-4 text-[var(--bo-success)]" aria-hidden /> : <ArrowDownRight className="size-4 text-[var(--bo-danger)]" aria-hidden />}
                  {label}
                </span>
                <span className="tabular-nums text-foreground">{money(Math.abs(value))}</span>
              </li>
            ))}
            <li className="flex items-center justify-between border-t border-border pt-3 font-medium">
              <span>Neto</span>
              <span className={cn("tabular-nums", mv.net >= 0 ? "text-[var(--bo-success)]" : "text-[var(--bo-danger)]")}>
                {mv.net >= 0 ? "+" : "−"}{money(Math.abs(mv.net))}
              </span>
            </li>
          </ul>
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-4 text-xs">
            <div><p className="text-muted-foreground">Cancelaciones 90 días</p><p className="mt-0.5 text-base font-semibold tabular-nums">{kpis.churned_90d}</p></div>
            <div><p className="text-muted-foreground">Suspendidos</p><p className="mt-0.5 text-base font-semibold tabular-nums">{kpis.suspended}</p></div>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Qué atender hoy" className="lg:col-span-2" padded={false}>
          <div className="flex gap-1 overflow-x-auto px-4 pt-3 pb-2" role="tablist">
            {QUEUES.map((q) => {
              const Icon = q.icon;
              const count = (aq[q.key] || []).length;
              return (
                <button
                  key={q.key}
                  role="tab"
                  aria-selected={queue === q.key}
                  onClick={() => setQueue(q.key)}
                  className={cn("flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition-colors",
                    queue === q.key ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground")}
                >
                  <Icon className="size-3.5" aria-hidden /> {q.label}
                  <span className={cn("rounded-full px-1.5 tabular-nums", count ? "bg-primary/20 text-foreground" : "bg-muted")}>{count}</span>
                </button>
              );
            })}
          </div>
          {rows.length === 0 ? (
            <Empty icon={CheckCircle2} title="Todo en orden">{activeQueue.empty}</Empty>
          ) : (
            <ul className="divide-y divide-border/60">
              {rows.slice(0, 12).map((r) => {
                const href = `/backoffice/clientes/${r.organization_id || r.id}`;
                return (
                  <li key={`${queue}-${r.id}`}>
                    <Link href={href} className="flex items-center gap-3 px-5 py-3 hover:bg-accent/40">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-foreground">{queue === "tasks_due" ? r.body : r.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {queue === "tasks_due" ? r.organization_name : r.email || r.phone}
                        </p>
                      </div>
                      {r.plan && <PlanBadge plan={r.plan} />}
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{activeQueue.detail(r)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-4">
          <Card title="Salud de la cartera" description={`${kpis.customers_total} clientes`}>
            <SegmentedBar
              segments={["healthy", "attention", "risk"].map((k) => ({
                key: k, label: healthMeta(k).label, color: healthMeta(k).color, icon: healthMeta(k).Icon, value: healthMix[k] || 0,
              }))}
            />
            <Link href="/backoffice/clientes?salud=risk" className="mt-4 inline-flex items-center gap-1 text-xs text-primary hover:underline">
              <AlertTriangle className="size-3.5" aria-hidden /> Ver clientes en riesgo
            </Link>
          </Card>

          <Card title="MRR por plan">
            {Object.keys(planMix).length === 0 ? (
              <p className="text-sm text-muted-foreground">Aún no hay clientes de pago.</p>
            ) : (
              <ul className="space-y-3">
                {Object.entries(planMix).sort((a, b) => b[1].mrr - a[1].mrr).map(([plan, v]) => (
                  <li key={plan}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-foreground">{PLAN_LABEL[plan] || plan} <span className="text-xs text-muted-foreground">· {v.count}</span></span>
                      <span className="tabular-nums text-foreground">{money(v.mrr)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${(v.mrr / totalPlanMrr) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Card title="Nuevos clientes por mes" description="Altas en los últimos 12 meses" className="mt-4">
        <MonthlyBars data={series} dataKey="signups" height={160} label="Nuevos clientes por mes" />
      </Card>
    </>
  );
}
