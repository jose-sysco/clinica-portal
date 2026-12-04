"use client";

// Primitivas visuales del backoffice. Usan los tokens del tema .backoffice
// (globals.css), sin colores escritos a mano salvo los de estado.

import * as Dialog from "@radix-ui/react-dialog";
import { AlertTriangle, CheckCircle2, Loader2, ShieldAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";

// ── Formato ──────────────────────────────────────────────────────────────────

export const money = (v, currency = "GTQ") =>
  v === null || v === undefined
    ? "—"
    : `${currency === "USD" ? "US$" : "Q"}${Number(v).toLocaleString("es-GT", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const number = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("es-GT"));

export const pct = (v) => (v === null || v === undefined ? "—" : `${Number(v).toLocaleString("es-GT", { maximumFractionDigits: 1 })}%`);

export function formatDate(iso, opts = { day: "numeric", month: "short", year: "numeric" }) {
  if (!iso) return "—";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00`) : new Date(iso);
  return d.toLocaleDateString("es-GT", opts);
}

export function formatDateTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("es-GT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function timeAgo(iso) {
  if (!iso) return "nunca";
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "hace un momento";
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  if (d < 31) return `hace ${d} d`;
  const mo = Math.round(d / 30);
  return mo < 12 ? `hace ${mo} meses` : `hace ${Math.round(mo / 12)} años`;
}

export const monthLabel = (ym) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("es-GT", { month: "short" }).replace(".", "");
};

// ── Etiquetas de dominio ─────────────────────────────────────────────────────

export const PLAN_LABEL = { trial: "Prueba", basic: "Básico", professional: "Profesional", enterprise: "Empresarial" };
export const STATUS_LABEL = { active: "Activo", suspended: "Suspendido", inactive: "Inactivo" };
export const ROLE_LABEL = { owner: "Dueño", support: "Soporte", sales: "Ventas", finance: "Finanzas" };

const HEALTH = {
  healthy:   { label: "Saludable", color: "var(--bo-success)", Icon: CheckCircle2 },
  attention: { label: "Atención",  color: "var(--bo-warning)", Icon: AlertTriangle },
  risk:      { label: "En riesgo", color: "var(--bo-danger)",  Icon: ShieldAlert },
};
export const healthMeta = (level) => HEALTH[level] || HEALTH.risk;

// ── Componentes ──────────────────────────────────────────────────────────────

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, description, action, className, children, padded = true }) {
  return (
    <section className={cn("rounded-xl border border-border bg-card", className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 px-5 pt-4">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-foreground">{title}</h2>}
            {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={padded ? "p-5" : ""}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, hint, tone }) {
  const toneColor = tone === "good" ? "var(--bo-success)" : tone === "bad" ? "var(--bo-danger)" : tone === "warn" ? "var(--bo-warning)" : undefined;
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3.5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{value}</p>
      {hint && <p className="mt-0.5 text-xs" style={{ color: toneColor || "var(--muted-foreground)" }}>{hint}</p>}
    </div>
  );
}

export function Badge({ children, color, className }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap", className)}
      style={color ? { color, borderColor: `color-mix(in srgb, ${color} 35%, transparent)`, background: `color-mix(in srgb, ${color} 12%, transparent)` } : undefined}
    >
      {children}
    </span>
  );
}

export function PlanBadge({ plan }) {
  const color = { trial: "var(--bo-warning)", basic: "var(--bo-info)", professional: "var(--bo-violet)", enterprise: "#22d3ee" }[plan];
  return <Badge color={color}>{PLAN_LABEL[plan] || plan}</Badge>;
}

export function StatusBadge({ status }) {
  const color = { active: "var(--bo-success)", suspended: "var(--bo-danger)", inactive: "#94a3b8" }[status];
  return <Badge color={color}>{STATUS_LABEL[status] || status}</Badge>;
}

export function HealthBadge({ health, showScore = true }) {
  if (!health) return <span className="text-xs text-muted-foreground">—</span>;
  const { label, color, Icon } = healthMeta(health.level);
  return (
    <Badge color={color}>
      <Icon className="size-3" aria-hidden />
      {label}
      {showScore && <span className="tabular-nums opacity-80">· {health.score}</span>}
    </Badge>
  );
}

export function Button({ variant = "secondary", size = "md", loading, className, children, ...props }) {
  const variants = {
    primary:   "bg-primary text-primary-foreground hover:bg-primary/90",
    secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/70 border border-border",
    ghost:     "text-muted-foreground hover:text-foreground hover:bg-accent",
    danger:    "bo-btn-danger",
    warning:   "bo-btn-warning",
  };
  const sizes = { sm: "h-8 px-3 text-xs", md: "h-9 px-3.5 text-sm", lg: "h-11 px-5 text-sm" };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        variants[variant], sizes[size], className
      )}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

const fieldClass =
  "w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-ring/60";

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</span>}
      {children}
      {hint && <span className="mt-1 block text-xs text-muted-foreground/80">{hint}</span>}
    </label>
  );
}

export function Input(props) {
  return <input {...props} className={cn(fieldClass, "h-9", props.className)} />;
}

export function Textarea(props) {
  return <textarea {...props} className={cn(fieldClass, "min-h-20", props.className)} />;
}

export function Select({ children, ...props }) {
  return (
    <select {...props} className={cn(fieldClass, "h-9 pr-8", props.className)}>
      {children}
    </select>
  );
}

export function Modal({ open, onOpenChange, title, description, children, footer, width = "max-w-lg" }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
        <Dialog.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-card p-5 shadow-2xl focus:outline-none max-h-[90vh] overflow-y-auto",
            width
          )}
        >
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <Dialog.Title className="text-base font-semibold text-foreground">{title}</Dialog.Title>
              {description && <Dialog.Description className="mt-1 text-sm text-muted-foreground">{description}</Dialog.Description>}
            </div>
            <Dialog.Close className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Cerrar">
              <X className="size-4" />
            </Dialog.Close>
          </div>
          {children}
          {footer && <div className="mt-5 flex justify-end gap-2">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      {Icon && <Icon className="size-8 text-muted-foreground/50 mb-2" aria-hidden />}
      <p className="text-sm font-medium text-foreground">{title}</p>
      {children && <p className="mt-1 text-xs text-muted-foreground max-w-sm">{children}</p>}
    </div>
  );
}

export function Loading({ label = "Cargando…" }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" aria-hidden /> {label}
    </div>
  );
}

export function Table({ columns, rows, rowKey = "id", empty, onRowClick }) {
  if (!rows?.length) return empty || <Empty title="Sin datos" />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border">
            {columns.map((c) => (
              <th key={c.key} className={cn("px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground whitespace-nowrap", c.align === "right" && "text-right", c.className)}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r[rowKey]}
              onClick={onRowClick ? () => onRowClick(r) : undefined}
              className={cn("border-b border-border/60 last:border-0", onRowClick && "cursor-pointer hover:bg-accent/40")}
            >
              {columns.map((c) => (
                <td key={c.key} className={cn("px-4 py-3 align-middle text-foreground", c.align === "right" && "text-right tabular-nums", c.className)}>
                  {c.render ? c.render(r) : r[c.key] ?? "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
