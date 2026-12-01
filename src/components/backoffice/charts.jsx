"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { monthLabel } from "./ui";

// Barras de una sola serie (sin leyenda: el título de la tarjeta la nombra).
// Marcas finas con puntas redondeadas, cuadrícula y ejes discretos, tooltip
// al pasar el cursor y textos en tinta de texto (no en el color de la serie).
export function MonthlyBars({ data, dataKey, format = (v) => v, color = "var(--primary)", height = 220, label }) {
  return (
    <div style={{ height }} role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="0" />
          <XAxis
            dataKey="month"
            tickFormatter={monthLabel}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            interval={0}
          />
          <YAxis
            width={56}
            tickFormatter={format}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            allowDecimals={false}
          />
          <Tooltip
            cursor={{ fill: "color-mix(in srgb, var(--foreground) 6%, transparent)" }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-xl">
                  <p className="text-muted-foreground capitalize">
                    {new Date(`${payload[0].payload.month}-01T12:00:00`).toLocaleDateString("es-GT", { month: "long", year: "numeric" })}
                  </p>
                  <p className="mt-0.5 font-semibold tabular-nums text-foreground">{format(payload[0].value)}</p>
                </div>
              ) : null
            }
          />
          <Bar dataKey={dataKey} fill={color} radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Barra segmentada horizontal para distribuciones de estado (p. ej. salud).
// Cada segmento lleva su etiqueta y conteo debajo: nunca sólo color.
export function SegmentedBar({ segments }) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  return (
    <div>
      <div className="flex h-2.5 w-full gap-[2px] overflow-hidden rounded-full bg-muted">
        {segments.filter((s) => s.value > 0).map((s) => (
          <div key={s.key} style={{ width: `${(s.value / total) * 100}%`, background: s.color }} title={`${s.label}: ${s.value}`} />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs">
        {segments.map((s) => {
          const Icon = s.icon;
          return (
            <li key={s.key} className="flex items-center gap-1.5 text-muted-foreground">
              {Icon ? <Icon className="size-3.5" style={{ color: s.color }} aria-hidden /> : <span className="size-2 rounded-full" style={{ background: s.color }} />}
              {s.label}
              <span className="font-semibold tabular-nums text-foreground">{s.value}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Barras diarias (últimos 7 días), una sola serie.
export function DailyBars({ data, color = "var(--primary)", height = 150, label }) {
  const dayLabel = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("es-GT", { weekday: "short" }).replace(".", "");
  return (
    <div style={{ height }} role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="day" tickFormatter={dayLabel} tickLine={false} axisLine={false}
                 tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} interval={0} />
          <YAxis width={32} tickLine={false} axisLine={false} allowDecimals={false}
                 tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
          <Tooltip
            cursor={{ fill: "color-mix(in srgb, var(--foreground) 6%, transparent)" }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-xl">
                  <p className="text-muted-foreground capitalize">
                    {new Date(`${payload[0].payload.day}T12:00:00`).toLocaleDateString("es-GT", { weekday: "long", day: "numeric", month: "short" })}
                  </p>
                  <p className="mt-0.5 font-semibold tabular-nums text-foreground">{payload[0].value}</p>
                </div>
              ) : null
            }
          />
          <Bar dataKey="count" fill={color} radius={[4, 4, 0, 0]} maxBarSize={24} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
