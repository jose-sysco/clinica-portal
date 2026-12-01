"use client";

import { useEffect, useState } from "react";
import { Copy, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { useBackofficeUser } from "@/components/backoffice/MeContext";
import { Button, Card, Loading, PageHeader, ROLE_LABEL } from "@/components/backoffice/ui";

export default function AccountPage() {
  const me = useBackofficeUser();
  const [mfa, setMfa] = useState(null);
  const [codes, setCodes] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    backofficeApi.get("/api/superadmin/mfa").then(({ data }) => setMfa(data)).catch((e) => toast.error(apiError(e)));
  }, []);

  const regenerate = async () => {
    setLoading(true);
    try {
      const { data } = await backofficeApi.post("/api/superadmin/mfa/backup_codes");
      setCodes(data.backup_codes);
      setMfa((m) => ({ ...m, backup_codes_remaining: data.backup_codes.length }));
    } catch (e) { toast.error(apiError(e)); } finally { setLoading(false); }
  };

  return (
    <>
      <PageHeader title="Mi cuenta" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Datos">
          <dl className="space-y-3 text-sm">
            <div><dt className="text-xs text-muted-foreground">Nombre</dt><dd>{me?.full_name}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Correo</dt><dd>{me?.email}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Rol</dt><dd>{ROLE_LABEL[me?.backoffice_role]}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-muted-foreground">Para cambiar tu contraseña pídesela a otro dueño del equipo.</p>
        </Card>
        <Card title="Verificación en dos pasos">
          {!mfa ? <Loading /> : (
            <>
              <p className="flex items-center gap-2 text-sm text-[var(--bo-success)]"><ShieldCheck className="size-4" aria-hidden /> Activa</p>
              <p className="mt-2 text-sm text-muted-foreground">Te quedan <strong className="text-foreground">{mfa.backup_codes_remaining}</strong> códigos de respaldo.</p>
              {codes ? (
                <>
                  <div className="my-4 grid grid-cols-2 gap-2 rounded-lg bg-muted p-4 font-mono text-sm">
                    {codes.map((c) => <span key={c}>{c}</span>)}
                  </div>
                  <Button onClick={() => { navigator.clipboard.writeText(codes.join("\n")); toast.success("Copiados"); }}>
                    <Copy className="size-4" aria-hidden /> Copiar
                  </Button>
                  <p className="mt-2 text-xs text-muted-foreground">Guárdalos ahora: no se volverán a mostrar. Los anteriores ya no sirven.</p>
                </>
              ) : (
                <Button className="mt-4" onClick={regenerate} loading={loading}>Generar códigos nuevos</Button>
              )}
            </>
          )}
        </Card>
      </div>
    </>
  );
}
