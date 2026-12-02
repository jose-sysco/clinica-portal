"use client";

import { useEffect, useState } from "react";
import { KeyRound, Plus, ShieldCheck, ShieldOff, UserCog } from "lucide-react";
import { toast } from "sonner";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { useBackofficeUser } from "@/components/backoffice/MeContext";
import {
  Badge, Button, Card, Field, Input, Loading, Modal, PageHeader, ROLE_LABEL, Select, Table, timeAgo,
} from "@/components/backoffice/ui";

const ROLE_HELP = {
  owner:   "Todo, incluida la bitácora, el equipo y exportar datos clínicos.",
  support: "Ver clientes y entrar como cliente (con motivo). Sin cobros.",
  sales:   "Ver clientes, dar de alta y editar licencias, comisiones.",
  finance: "Cobros, pagos, vendedores y comisiones.",
};

function MemberDialog({ open, onOpenChange, member, onSaved }) {
  const isNew = !member;
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) setForm(member ? { first_name: member.first_name, last_name: member.last_name, phone: member.phone || "",
                                 backoffice_role: member.backoffice_role, status: member.status }
                             : { first_name: "", last_name: "", email: "", phone: "", backoffice_role: "support", password: "" });
  }, [open, member]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (isNew) {
        await backofficeApi.post("/api/superadmin/users", { user: form });
        toast.success("Miembro creado. Deberá activar su verificación en dos pasos al entrar.");
      } else {
        await backofficeApi.patch(`/api/superadmin/users/${member.id}`, { user: form });
        toast.success("Cambios guardados");
      }
      onOpenChange(false);
      onSaved();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={isNew ? "Nuevo miembro del equipo" : `Editar a ${member?.full_name}`}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Nombre"><Input value={form.first_name || ""} onChange={set("first_name")} required /></Field>
          <Field label="Apellido"><Input value={form.last_name || ""} onChange={set("last_name")} required /></Field>
        </div>
        {isNew && <Field label="Correo"><Input type="email" value={form.email || ""} onChange={set("email")} required /></Field>}
        <Field label="Rol" hint={ROLE_HELP[form.backoffice_role]}>
          <Select value={form.backoffice_role || "support"} onChange={set("backoffice_role")}>
            {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        {!isNew && (
          <Field label="Estado">
            <Select value={form.status || "active"} onChange={set("status")}>
              <option value="active">Activo</option><option value="inactive">Inactivo (sin acceso)</option>
            </Select>
          </Field>
        )}
        {isNew && (
          <Field label="Contraseña temporal" hint="Mínimo 12 caracteres, letras y números. Compártela por un canal seguro.">
            <Input type="password" value={form.password || ""} onChange={set("password")} autoComplete="new-password" required />
          </Field>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" variant="primary" loading={saving}>{isNew ? "Crear" : "Guardar"}</Button>
        </div>
      </form>
    </Modal>
  );
}

function PasswordDialog({ member, onOpenChange }) {
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await backofficeApi.patch(`/api/superadmin/users/${member.id}/change_password`, { password });
      toast.success("Contraseña actualizada. Se cerraron sus sesiones.");
      onOpenChange(false);
    } catch (err) { toast.error(apiError(err)); } finally { setSaving(false); }
  };
  return (
    <Modal open={!!member} onOpenChange={onOpenChange} title={`Nueva contraseña para ${member?.full_name}`} width="max-w-md">
      <form onSubmit={save} className="space-y-4">
        <Field label="Contraseña" hint="Mínimo 12 caracteres, letras y números.">
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" autoFocus required />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" variant="primary" loading={saving}>Actualizar</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function TeamPage() {
  const me = useBackofficeUser();
  const [team, setTeam] = useState(null);
  const [editing, setEditing] = useState(undefined); // undefined cerrado, null nuevo, objeto editar
  const [pwMember, setPwMember] = useState(null);

  const load = () => backofficeApi.get("/api/superadmin/users").then(({ data }) => setTeam(data.data)).catch((e) => toast.error(apiError(e)));
  useEffect(() => { load(); }, []);

  const resetMfa = async (m) => {
    if (!confirm(`¿Reiniciar la verificación en dos pasos de ${m.full_name}? Deberá configurarla de nuevo en su próximo ingreso.`)) return;
    try {
      await backofficeApi.post(`/api/superadmin/users/${m.id}/reset_mfa`);
      toast.success("Verificación reiniciada");
      load();
    } catch (e) { toast.error(apiError(e)); }
  };

  return (
    <>
      <PageHeader title="Equipo" subtitle="Personas de Agendia con acceso al backoffice"
                  actions={<Button variant="primary" onClick={() => setEditing(null)}><Plus className="size-4" aria-hidden /> Nuevo miembro</Button>} />
      <Card padded={false}>
        {!team ? <Loading /> : (
          <Table
            rows={team}
            columns={[
              { key: "full_name", label: "Nombre", render: (m) => <div><p>{m.full_name}{m.id === me?.id && <span className="ml-1.5 text-xs text-muted-foreground">(tú)</span>}</p><p className="text-xs text-muted-foreground">{m.email}</p></div> },
              { key: "role", label: "Rol", render: (m) => <span className="text-sm">{ROLE_LABEL[m.backoffice_role]}</span> },
              { key: "mfa", label: "Dos pasos", render: (m) => m.mfa_enabled
                  ? <Badge color="var(--bo-success)"><ShieldCheck className="size-3" aria-hidden />Activa</Badge>
                  : <Badge color="var(--bo-warning)"><ShieldOff className="size-3" aria-hidden />Pendiente</Badge> },
              { key: "status", label: "Estado", render: (m) => <span className="text-xs">{m.status === "active" ? "Activo" : "Inactivo"}</span> },
              { key: "last_login_at", label: "Último ingreso", render: (m) => <span className="text-xs text-muted-foreground">{timeAgo(m.last_login_at)}{m.last_login_ip && ` · ${m.last_login_ip}`}</span> },
              { key: "actions", label: "", render: (m) => (
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setEditing(m)} aria-label="Editar"><UserCog className="size-4" /></Button>
                  <Button size="sm" variant="ghost" onClick={() => setPwMember(m)} aria-label="Cambiar contraseña"><KeyRound className="size-4" /></Button>
                  {m.mfa_enabled && m.id !== me?.id && <Button size="sm" variant="ghost" onClick={() => resetMfa(m)} aria-label="Reiniciar MFA"><ShieldOff className="size-4" /></Button>}
                </div>
              ) },
            ]}
          />
        )}
      </Card>
      <p className="mt-3 text-xs text-muted-foreground">Crear, editar o cambiar contraseñas pide reconfirmar tu código de verificación.</p>
      <MemberDialog open={editing !== undefined} onOpenChange={(o) => !o && setEditing(undefined)} member={editing || null} onSaved={load} />
      <PasswordDialog member={pwMember} onOpenChange={(o) => !o && setPwMember(null)} />
    </>
  );
}
