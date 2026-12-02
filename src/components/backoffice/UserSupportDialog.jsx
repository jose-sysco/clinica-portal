"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { KeyRound, LogOut, MailCheck, MailPlus, Unlock } from "lucide-react";
import { toast } from "sonner";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { ReasonDialog } from "./security";
import { Badge, Button, Field, Input, Loading, Modal, Select, formatDateTime, timeAgo } from "./ui";
import { cn } from "@/lib/utils";

export const CLINIC_ROLE_LABEL = { admin: "Administrador", doctor: "Doctor", receptionist: "Recepción", patient: "Paciente" };
export const USER_STATUS_LABEL = { active: "Activo", inactive: "Inactivo", banned: "Bloqueado" };

// Chips de estado de un usuario de clínica (lista y ficha).
export function UserStatusChips({ user }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      {user.status !== "active"
        ? <Badge color="#94a3b8">{USER_STATUS_LABEL[user.status] || user.status}</Badge>
        : <Badge color="var(--bo-success)">Activo</Badge>}
      {!user.email_verified && <Badge color="var(--bo-warning)">Sin verificar correo</Badge>}
      {user.login_locked && <Badge color="var(--bo-danger)">Login bloqueado</Badge>}
    </span>
  );
}

const ACTIONS = {
  verify_email:        { title: "Marcar correo como verificado", description: "Úsalo sólo si confirmaste por otro medio que el correo es del usuario.", confirm: "Marcar verificado", tone: "warning" },
  send_password_reset: { title: "Enviar enlace para restablecer contraseña", description: "El usuario recibirá un correo para crear una contraseña nueva. Nadie del equipo ve ni define la contraseña.", confirm: "Enviar enlace", tone: "primary" },
  unlock:              { title: "Desbloquear inicio de sesión", description: "Reinicia el contador de intentos fallidos para que pueda volver a intentar ahora mismo.", confirm: "Desbloquear", tone: "primary" },
  sign_out_all:        { title: "Cerrar todas sus sesiones", description: "Lo saca de inmediato de todos sus dispositivos (y de cualquier sesión de soporte abierta). Tendrá que iniciar sesión de nuevo.", confirm: "Cerrar sesiones", tone: "danger" },
  status:              { title: "Cambiar estado del usuario", description: "Un usuario inactivo o bloqueado no puede iniciar sesión y se cierran sus sesiones.", confirm: "Guardar", tone: "warning" },
};

export function UserSupportDialog({ userId, open, onOpenChange, onChanged }) {
  const [u, setU]           = useState(null);
  const [form, setForm]     = useState(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy]     = useState(null);
  const [reasonFor, setReasonFor] = useState(null);

  const load = useCallback(() => {
    if (!userId) return;
    backofficeApi.get(`/api/superadmin/support_users/${userId}`)
      .then(({ data }) => {
        setU(data);
        setForm({ first_name: data.first_name, last_name: data.last_name, phone: data.phone || "", role: data.role, status: data.status });
      })
      .catch((e) => toast.error(apiError(e)));
  }, [userId]);

  useEffect(() => {
    if (open) { setU(null); load(); } // eslint-disable-line react-hooks/set-state-in-effect
  }, [open, load]);

  const changed = () => { load(); onChanged?.(); };

  const runAction = async (action, reason) => {
    setBusy(action);
    try {
      const { data } = await backofficeApi.post(`/api/superadmin/support_users/${userId}/${action}`, reason ? { reason } : {});
      toast.success(data.message || "Listo");
      setReasonFor(null);
      changed();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setBusy(null);
    }
  };

  const save = async (reason) => {
    setSaving(true);
    try {
      const payload = { ...form };
      if (u.role === "patient") delete payload.role;
      if (reason) payload.reason = reason;
      await backofficeApi.patch(`/api/superadmin/support_users/${userId}`, payload);
      toast.success("Usuario actualizado");
      setReasonFor(null);
      changed();
    } catch (err) {
      toast.error(err?.response?.data?.errors?.join(", ") || apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (form.status !== u.status) setReasonFor("status");
    else save();
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const dirty = u && form && ["first_name", "last_name", "phone", "role", "status"].some((k) => (form[k] || "") !== (u[k] || ""));

  return (
    <>
      <Modal open={open} onOpenChange={onOpenChange} width="max-w-3xl"
             title={u ? u.full_name : "Usuario"}
             description={u ? `${u.email} · ${CLINIC_ROLE_LABEL[u.role] || u.role}` : undefined}>
        {!u || !form ? <Loading /> : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <UserStatusChips user={u} />
              <Link href={`/backoffice/clientes/${u.organization.id}`} className="text-xs text-primary hover:underline">
                {u.organization.name} →
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <Info label="Último ingreso" value={u.last_login_at ? timeAgo(u.last_login_at) : "Nunca"} />
              <Info label="Intentos fallidos (1 h)" value={`${u.login_attempts_last_hour} de ${u.login_attempts_limit}`}
                    tone={u.login_locked ? "bad" : undefined} />
              <Info label="Dispositivos con sesión" value={u.active_sessions} />
              <Info label="Alta" value={formatDateTime(u.created_at)} />
            </div>

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Acciones de soporte</h3>
              <div className="flex flex-wrap gap-2">
                {!u.email_verified && (
                  <>
                    <Button size="sm" loading={busy === "resend_verification"} onClick={() => runAction("resend_verification")}>
                      <MailPlus className="size-4" aria-hidden /> Reenviar verificación
                    </Button>
                    <Button size="sm" onClick={() => setReasonFor("verify_email")}><MailCheck className="size-4" aria-hidden /> Marcar verificado</Button>
                  </>
                )}
                <Button size="sm" onClick={() => setReasonFor("send_password_reset")}><KeyRound className="size-4" aria-hidden /> Enlace de contraseña</Button>
                <Button size="sm" onClick={() => setReasonFor("unlock")} disabled={u.login_attempts_last_hour === 0}
                        title={u.login_attempts_last_hour === 0 ? "No tiene intentos fallidos en la última hora" : undefined}>
                  <Unlock className="size-4" aria-hidden /> Desbloquear login
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setReasonFor("sign_out_all")}>
                  <LogOut className="size-4" aria-hidden /> Cerrar sesiones
                </Button>
              </div>
            </section>

            <form onSubmit={submit} className="rounded-lg border border-border p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Datos del usuario</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nombre"><Input value={form.first_name} onChange={set("first_name")} required /></Field>
                <Field label="Apellido"><Input value={form.last_name} onChange={set("last_name")} required /></Field>
                <Field label="Teléfono"><Input value={form.phone} onChange={set("phone")} /></Field>
                {u.role !== "patient" && (
                  <Field label="Rol">
                    <Select value={form.role} onChange={set("role")}>
                      {["admin", "doctor", "receptionist"].map((r) => <option key={r} value={r}>{CLINIC_ROLE_LABEL[r]}</option>)}
                    </Select>
                  </Field>
                )}
                <Field label="Estado" hint="Cambiarlo pide un motivo">
                  <Select value={form.status} onChange={set("status")}>
                    {Object.entries(USER_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </Select>
                </Field>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">El correo no se puede cambiar: es con el que inicia sesión.</p>
              <div className="mt-3 flex justify-end">
                <Button type="submit" variant="primary" size="sm" loading={saving} disabled={!dirty}>Guardar cambios</Button>
              </div>
            </form>

            <div className="grid gap-4 md:grid-cols-2">
              <section>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Inicios de sesión</h3>
                {u.logins.length === 0 ? <p className="text-xs text-muted-foreground">Sin registros.</p> : (
                  <ul className="space-y-1.5 text-xs">
                    {u.logins.slice(0, 10).map((l, i) => (
                      <li key={i} className="flex justify-between gap-2">
                        <span className={cn(l.success ? "text-foreground" : "text-[var(--bo-danger)]")}>
                          {l.success ? "Correcto" : `Falló${l.failure_reason ? ` · ${l.failure_reason}` : ""}`}
                        </span>
                        <span className="shrink-0 text-muted-foreground">{formatDateTime(l.created_at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Correos enviados</h3>
                {u.emails.length === 0 ? <p className="text-xs text-muted-foreground">Ningún correo registrado.</p> : (
                  <ul className="space-y-1.5 text-xs">
                    {u.emails.slice(0, 10).map((e) => (
                      <li key={e.id} className="flex justify-between gap-2">
                        <span className="min-w-0 truncate" title={e.error || e.subject}>
                          {e.status === "failed" && <span className="text-[var(--bo-danger)]">Falló · </span>}{e.label}
                        </span>
                        <span className="shrink-0 text-muted-foreground">{formatDateTime(e.created_at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        )}
      </Modal>

      {reasonFor && (
        <ReasonDialog
          open onOpenChange={(o) => !o && setReasonFor(null)}
          title={ACTIONS[reasonFor].title} description={ACTIONS[reasonFor].description}
          confirmLabel={ACTIONS[reasonFor].confirm} tone={ACTIONS[reasonFor].tone}
          onConfirm={(reason) => (reasonFor === "status" ? save(reason) : runAction(reasonFor, reason))}
        />
      )}
    </>
  );
}

function Info({ label, value, tone }) {
  return (
    <div className="rounded-lg border border-border px-3 py-2">
      <p className="text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 text-sm font-medium tabular-nums", tone === "bad" && "text-[var(--bo-danger)]")}>{value}</p>
    </div>
  );
}
