"use client";

import { useState, useEffect } from "react";
import superadminApi from "@/lib/superadminApi";
import { toast } from "sonner";

const PLAN_COLORS = {
  trial:        { label: "Trial",       color: "var(--bo-warning)" },
  basic:        { label: "Básico",      color: "#3b82f6" },
  professional: { label: "Profesional", color: "#8b5cf6" },
  enterprise:   { label: "Empresarial", color: "#06b6d4" },
};

const CATEGORY_LABELS = {
  core:          "Funcionalidades principales",
  communication: "Comunicación",
  team:          "Equipo",
  advanced:      "Avanzado",
};

export default function SuperadminPlansPage() {
  const [plans, setPlans]         = useState([]);
  const [allFeatures, setAll]     = useState({});
  const [alwaysOn, setAlwaysOn]   = useState([]);
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(null); // plan id being saved
  const [edited, setEdited]       = useState({});   // { planId: { features: [...], price_monthly: X } }

  useEffect(() => { fetchPlans(); }, []);

  const fetchPlans = async () => {
    setLoading(true);
    try {
      const r = await superadminApi.get("/api/superadmin/plan_configurations");
      setPlans(r.data.plans);
      setAll(r.data.features);
      setAlwaysOn(r.data.always_on || []);
      // Initialize edited state with current values
      const init = {};
      r.data.plans.forEach((p) => {
        init[p.id] = { features: [...p.features], price_monthly: p.price_monthly };
      });
      setEdited(init);
    } catch {
      toast.error("Error al cargar configuraciones de planes");
    } finally {
      setLoading(false);
    }
  };

  const toggleFeature = (planId, featureKey) => {
    if (alwaysOn.includes(featureKey)) return; // base del producto: siempre incluida
    setEdited((prev) => {
      const current = prev[planId]?.features || [];
      const has = current.includes(featureKey);
      return {
        ...prev,
        [planId]: {
          ...prev[planId],
          features: has ? current.filter((f) => f !== featureKey) : [...current, featureKey],
        },
      };
    });
  };

  const updatePrice = (planId, value) => {
    setEdited((prev) => ({
      ...prev,
      [planId]: { ...prev[planId], price_monthly: value },
    }));
  };

  const savePlan = async (plan) => {
    const data    = edited[plan.id];
    const removed = plan.features.filter((f) => !data.features.includes(f));
    if (removed.length && plan.customers_count > 0) {
      const names = removed.map((f) => allFeatures[f]?.label || f).join(", ");
      if (!window.confirm(
        `Vas a quitar ${names} del plan ${PLAN_COLORS[plan.plan]?.label || plan.name}.\n\n` +
        `${plan.customers_count} cliente(s) con este plan dejarán de tener acceso de inmediato. ¿Continuar?`
      )) return;
    }
    setSaving(plan.id);
    try {
      await superadminApi.patch(`/api/superadmin/plan_configurations/${plan.id}`, {
        features:      data.features,
        price_monthly: data.price_monthly,
      });
      // Update local plans state
      setPlans((prev) => prev.map((p) =>
        p.id === plan.id ? { ...p, features: data.features, price_monthly: data.price_monthly } : p
      ));
      toast.success(`Plan ${PLAN_COLORS[plan.plan]?.label || plan.name} guardado`);
    } catch (err) {
      toast.error(err?.response?.data?.errors?.join(", ") || "Error al guardar el plan");
    } finally {
      setSaving(null);
    }
  };

  const isDirty = (plan) => {
    if (!edited[plan.id]) return false;
    const orig = plans.find((p) => p.id === plan.id);
    if (!orig) return false;
    const e = edited[plan.id];
    if (e.price_monthly !== orig.price_monthly) return true;
    const origF = [...orig.features].sort().join(",");
    const editF = [...e.features].sort().join(",");
    return origF !== editF;
  };

  // Group features by category
  const featuresByCategory = Object.entries(allFeatures).reduce((acc, [key, meta]) => {
    const cat = meta.category || "core";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push({ key, ...meta });
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold" style={{ color: "var(--foreground)" }}>Planes y funcionalidades</h1>
        <p className="text-sm mt-1" style={{ color: "var(--muted-foreground)" }}>
          Define qué funcionalidades incluye cada plan. Los cambios aplican de inmediato a todos los clientes del plan y quedan en la auditoría.
        </p>
      </div>

      {/* Pricing summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {plans.map((plan) => {
          const meta  = PLAN_COLORS[plan.plan] || {};
          const dirty = isDirty(plan);
          return (
            <div
              key={plan.id}
              className="rounded-xl p-4"
              style={{ backgroundColor: "var(--card)", border: `1px solid ${dirty ? "var(--border)" : "var(--card)"}` }}
            >
              <p className="text-xs font-semibold mb-2" style={{ color: meta.color || "var(--muted-foreground)" }}>
                {meta.label || plan.name}
              </p>
              <div className="flex items-center gap-1 mb-1">
                <span className="text-xs" style={{ color: "var(--muted-foreground)" }} title="Quetzales">Q</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={edited[plan.id]?.price_monthly ?? plan.price_monthly}
                  onChange={(e) => updatePrice(plan.id, parseFloat(e.target.value) || 0)}
                  className="text-lg font-bold w-full outline-none bg-transparent"
                  style={{ color: "var(--foreground)" }}
                />
              </div>
              <p className="text-xs mb-3" style={{ color: "var(--muted-foreground)" }}>por mes</p>
              <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>
                {edited[plan.id]?.features?.length || 0} funcionalidades
                {typeof plan.customers_count === "number" && <> · {plan.customers_count} cliente{plan.customers_count === 1 ? "" : "s"}</>}
              </p>
              {dirty && (
                <button
                  onClick={() => savePlan(plan)}
                  disabled={saving === plan.id}
                  className="mt-3 w-full text-xs font-semibold py-1.5 rounded-lg disabled:opacity-50"
                  style={{ backgroundColor: meta.color || "#3b82f6", color: "#ffffff" }}
                >
                  {saving === plan.id ? "Guardando..." : "Guardar cambios"}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Feature matrix */}
      {Object.entries(featuresByCategory).map(([category, features]) => (
        <div key={category} className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
          <div className="px-5 py-3" style={{ backgroundColor: "var(--card)", borderBottom: "1px solid var(--border)" }}>
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--muted-foreground)" }}>
              {CATEGORY_LABELS[category] || category}
            </p>
          </div>

          <table className="w-full">
            <thead>
              <tr style={{ backgroundColor: "var(--background)", borderBottom: "1px solid var(--border)" }}>
                <th className="text-left px-5 py-3 text-xs font-medium" style={{ color: "var(--muted-foreground)", width: "40%" }}>
                  Funcionalidad
                </th>
                {plans.map((plan) => {
                  const meta = PLAN_COLORS[plan.plan] || {};
                  return (
                    <th key={plan.id} className="text-center px-4 py-3 text-xs font-semibold" style={{ color: meta.color || "var(--muted-foreground)" }}>
                      {meta.label || plan.name}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {features.map((feature, i) => (
                <tr
                  key={feature.key}
                  style={{
                    backgroundColor: "var(--background)",
                    borderBottom: i < features.length - 1 ? "1px solid var(--border)" : "none",
                  }}
                >
                  <td className="px-5 py-3">
                    <p className="text-sm" style={{ color: "var(--foreground)" }}>
                      {feature.label}
                      {alwaysOn.includes(feature.key) && <span className="ml-2 text-[10px] uppercase tracking-wide" style={{ color: "var(--muted-foreground)" }}>Siempre incluida</span>}
                    </p>
                    <p className="text-xs" style={{ color: "var(--muted-foreground)", opacity: 0.75 }}>{feature.key}</p>
                  </td>
                  {plans.map((plan) => {
                    const locked  = alwaysOn.includes(feature.key);
                    const enabled = locked || (edited[plan.id]?.features?.includes(feature.key) ?? false);
                    const meta    = PLAN_COLORS[plan.plan] || {};
                    return (
                      <td key={plan.id} className="px-4 py-3 text-center">
                        <button
                          onClick={() => toggleFeature(plan.id, feature.key)}
                          disabled={locked}
                          aria-label={`${feature.label} en ${PLAN_COLORS[plan.plan]?.label || plan.name}: ${enabled ? "incluida" : "no incluida"}`}
                          className="w-8 h-8 rounded-lg flex items-center justify-center mx-auto transition-all disabled:cursor-not-allowed disabled:opacity-60"
                          style={{
                            backgroundColor: enabled ? `${meta.color}22` : "var(--card)",
                            border:          `1px solid ${enabled ? meta.color : "var(--border)"}`,
                          }}
                          title={locked ? "Base del producto: siempre incluida" : enabled ? "Quitar del plan" : "Agregar al plan"}
                        >
                          {enabled ? (
                            <span style={{ color: meta.color, fontSize: "14px" }}>✓</span>
                          ) : (
                            <span style={{ color: "var(--muted-foreground)", fontSize: "14px" }}>—</span>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      {/* Save all dirty plans */}
      {plans.some(isDirty) && (
        <div
          className="sticky bottom-0 px-5 py-4 rounded-xl flex items-center justify-between"
          style={{ backgroundColor: "var(--card)", border: "1px solid var(--border)" }}
        >
          <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>
            Tienes cambios sin guardar en {plans.filter(isDirty).length} plan(es)
          </p>
          <div className="flex gap-2">
            {plans.filter(isDirty).map((plan) => {
              const meta = PLAN_COLORS[plan.plan] || {};
              return (
                <button
                  key={plan.id}
                  onClick={() => savePlan(plan)}
                  disabled={saving === plan.id}
                  className="text-xs font-semibold px-4 py-2 rounded-lg disabled:opacity-50"
                  style={{ backgroundColor: meta.color || "#3b82f6", color: "#ffffff" }}
                >
                  {saving === plan.id ? "..." : `Guardar ${meta.label}`}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
