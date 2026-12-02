"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, UserSearch } from "lucide-react";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { CsvButton } from "@/components/backoffice/CsvButton";
import { CLINIC_ROLE_LABEL, UserStatusChips, UserSupportDialog } from "@/components/backoffice/UserSupportDialog";
import { Card, Empty, Input, Loading, PageHeader, Table, timeAgo } from "@/components/backoffice/ui";

function SupportUsersContent() {
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ]         = useState(params.get("q") || "");
  const [rows, setRows]   = useState(null);
  const [error, setError] = useState(null);
  const [openId, setOpenId] = useState(params.get("id") ? Number(params.get("id")) : null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const term = q.trim();
    const t = setTimeout(() => {
      if (term.length < 2) { setRows(null); setError(null); return; }
      backofficeApi.get("/api/superadmin/support_users", { params: { q: term } })
        .then(({ data }) => { setRows(data.data); setError(null); })
        .catch((e) => setError(apiError(e)));
      router.replace(`/backoffice/usuarios?q=${encodeURIComponent(term)}`, { scroll: false });
    }, 300);
    return () => clearTimeout(t);
  }, [q, reload, router]);

  return (
    <>
      <PageHeader
        title="Usuarios de clínicas"
        subtitle="Busca a cualquier usuario en todas las clínicas y resuelve su problema sin entrar a la base de datos"
        actions={<CsvButton kind="users" label="Todos los usuarios CSV" />}
      />

      <div className="relative mb-4 max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input value={q} onChange={(e) => setQ(e.target.value)} autoFocus className="pl-9"
               placeholder="Correo, nombre o teléfono…" aria-label="Buscar usuario" />
      </div>

      <Card padded={false}>
        {error ? <p className="p-5 text-sm text-[var(--bo-danger)]">{error}</p>
          : q.trim().length < 2 ? (
            <Empty icon={UserSearch} title="Busca un usuario">
              Escribe al menos 2 letras del correo, nombre o teléfono. Ej.: el correo con el que el cliente dice que no puede entrar.
            </Empty>
          ) : !rows ? <Loading /> : (
            <Table
              rows={rows}
              onRowClick={(u) => setOpenId(u.id)}
              empty={<Empty icon={UserSearch} title="Sin resultados">Ningún usuario de clínica coincide con “{q}”.</Empty>}
              columns={[
                { key: "full_name", label: "Usuario", render: (u) => <div><p>{u.full_name}</p><p className="text-xs text-muted-foreground">{u.email}</p></div> },
                { key: "organization", label: "Clínica", render: (u) => <span className="text-xs">{u.organization.name}</span> },
                { key: "role", label: "Rol", render: (u) => <span className="text-xs">{CLINIC_ROLE_LABEL[u.role] || u.role}</span> },
                { key: "status", label: "Estado", render: (u) => <UserStatusChips user={u} /> },
                { key: "last_login_at", label: "Último ingreso", render: (u) => <span className="text-xs text-muted-foreground">{u.last_login_at ? timeAgo(u.last_login_at) : "Nunca"}</span> },
              ]}
            />
          )}
      </Card>
      {rows?.length === 50 && <p className="mt-2 text-xs text-muted-foreground">Se muestran los primeros 50. Afina la búsqueda para ver más.</p>}

      <UserSupportDialog userId={openId} open={!!openId} onOpenChange={(o) => !o && setOpenId(null)} onChanged={() => setReload((n) => n + 1)} />
    </>
  );
}

export default function SupportUsersPage() {
  return <Suspense fallback={<Loading />}><SupportUsersContent /></Suspense>;
}
