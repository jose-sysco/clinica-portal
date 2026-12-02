"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download, Smartphone } from "lucide-react";
import { toast } from "sonner";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { Button, Loading } from "@/components/backoffice/ui";
import { CodeInput } from "@/components/backoffice/security";
import { ThemeToggle } from "@/components/theme-toggle";

// Configuración obligatoria de la verificación en dos pasos (TOTP).
export default function MfaSetupPage() {
  const [setup, setSetup]   = useState(null);
  const [code, setCode]     = useState("");
  const [codes, setCodes]   = useState(null);
  const [error, setError]   = useState(null);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved]   = useState(false);

  useEffect(() => {
    // Cada /setup genera un secreto nuevo: sólo vale la última respuesta.
    let current = true;
    (async () => {
      try {
        const { data: status } = await backofficeApi.get("/api/superadmin/mfa");
        if (status.enabled) { window.location.href = "/backoffice"; return; }
        const { data } = await backofficeApi.post("/api/superadmin/mfa/setup");
        if (current) setSetup(data);
      } catch (err) {
        if (current) setError(apiError(err, "No se pudo iniciar la configuración"));
      }
    })();
    return () => { current = false; };
  }, []);

  const enable = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { data } = await backofficeApi.post("/api/superadmin/mfa/enable", { code });
      setCodes(data.backup_codes);
    } catch (err) {
      setError(apiError(err, "Código incorrecto"));
      setCode("");
    } finally {
      setLoading(false);
    }
  };

  const codesText = codes ? `Agendia · códigos de respaldo\n\n${codes.join("\n")}\n\nCada código sirve una sola vez.` : "";

  return (
    <main className="relative min-h-screen grid place-items-center px-4 py-10">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6">
        {!codes ? (
          <>
            <div className="flex items-center gap-3 mb-5">
              <div className="grid size-10 place-items-center rounded-lg bg-primary/15 text-primary"><Smartphone className="size-5" aria-hidden /></div>
              <div>
                <h1 className="text-lg font-semibold">Activa la verificación en dos pasos</h1>
                <p className="text-sm text-muted-foreground">Obligatoria para el equipo de Agendia.</p>
              </div>
            </div>
            {!setup && !error && <Loading label="Preparando…" />}
            {setup && (
              <ol className="space-y-5 text-sm">
                <li>
                  <p className="font-medium">1. Instala Google Authenticator o Microsoft Authenticator (gratis).</p>
                </li>
                <li>
                  <p className="font-medium mb-3">2. Escanea este código QR con la app.</p>
                  <div className="mx-auto w-fit rounded-lg bg-white p-3" dangerouslySetInnerHTML={{ __html: setup.qr_svg }} />
                  <p className="mt-3 text-xs text-muted-foreground">¿No puedes escanear? Ingresa esta clave manualmente:</p>
                  <code className="mt-1 block break-all rounded-md bg-muted px-3 py-2 font-mono text-xs">{setup.secret}</code>
                </li>
                <li>
                  <p className="font-medium mb-2">3. Escribe el código de 6 dígitos que muestra la app.</p>
                  <form onSubmit={enable} className="space-y-3">
                    <CodeInput value={code} onChange={setCode} />
                    {error && <p className="text-sm text-[var(--bo-danger)]" role="alert">{error}</p>}
                    <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading} disabled={code.length !== 6}>
                      Activar
                    </Button>
                  </form>
                </li>
              </ol>
            )}
            {!setup && error && <p className="text-sm text-[var(--bo-danger)]" role="alert">{error}</p>}
          </>
        ) : (
          <>
            <h1 className="text-lg font-semibold">Guarda tus códigos de respaldo</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Si pierdes tu teléfono, cada código te deja entrar una vez. No se volverán a mostrar.
            </p>
            <div className="my-5 grid grid-cols-2 gap-2 rounded-lg bg-muted p-4 font-mono text-sm">
              {codes.map((c) => <span key={c}>{c}</span>)}
            </div>
            <div className="flex gap-2">
              <Button className="flex-1" onClick={() => { navigator.clipboard.writeText(codesText); toast.success("Copiados"); setSaved(true); }}>
                <Copy className="size-4" aria-hidden /> Copiar
              </Button>
              <Button className="flex-1" onClick={() => {
                const a = document.createElement("a");
                a.href = URL.createObjectURL(new Blob([codesText], { type: "text/plain" }));
                a.download = "agendia-codigos-respaldo.txt";
                a.click();
                setSaved(true);
              }}>
                <Download className="size-4" aria-hidden /> Descargar
              </Button>
            </div>
            <label className="mt-5 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="accent-blue-500" />
              Los guardé en un lugar seguro
            </label>
            <Button variant="primary" size="lg" className="mt-4 w-full" disabled={!saved} onClick={() => { window.location.href = "/backoffice"; }}>
              <Check className="size-4" aria-hidden /> Ir al backoffice
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
