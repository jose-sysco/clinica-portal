"use client";

import { useState } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { markBackofficeSession } from "@/lib/session";
import { Button, Field, Input } from "@/components/backoffice/ui";
import { CodeInput } from "@/components/backoffice/security";
import { ThemeToggle } from "@/components/theme-toggle";

export default function BackofficeLogin() {
  const [step, setStep]         = useState("password"); // password | mfa
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [mfaToken, setMfaToken] = useState(null);
  const [code, setCode]         = useState("");
  const [error, setError]       = useState(null);
  const [loading, setLoading]   = useState(false);

  const signIn = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { data } = await backofficeApi.post("/api/superadmin/auth/sign_in", { email, password });
      if (data.mfa_required) {
        setMfaToken(data.mfa_token);
        setStep("mfa");
      } else {
        // Primera vez: debe configurar la verificación en dos pasos
        markBackofficeSession();
        window.location.href = "/backoffice/mfa";
      }
    } catch (err) {
      setError(apiError(err, "No se pudo iniciar sesión"));
    } finally {
      setLoading(false);
    }
  };

  const verify = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { data } = await backofficeApi.post("/api/superadmin/auth/mfa", { mfa_token: mfaToken, code });
      markBackofficeSession();
      if (data.backup_code_used) {
        sessionStorage.setItem("bo_backup_notice", String(data.backup_codes_remaining));
      }
      window.location.href = "/backoffice";
    } catch (err) {
      const expired = err?.response?.data?.code === "mfa_expired";
      setError(apiError(err, "Código incorrecto"));
      setCode("");
      if (expired) setStep("password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen grid place-items-center px-4 py-10">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 grid size-12 place-items-center rounded-xl bg-primary/15 text-primary">
            {step === "password" ? <Lock className="size-6" aria-hidden /> : <ShieldCheck className="size-6" aria-hidden />}
          </div>
          <h1 className="text-xl font-semibold">Backoffice Agendia</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {step === "password" ? "Acceso exclusivo del equipo" : "Ingresa el código de tu app de autenticación"}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-6">
          {step === "password" ? (
            <form onSubmit={signIn} className="space-y-4">
              <Field label="Correo">
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoFocus required />
              </Field>
              <Field label="Contraseña">
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
              </Field>
              {error && <p className="text-sm text-[var(--bo-danger)]" role="alert">{error}</p>}
              <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>Continuar</Button>
            </form>
          ) : (
            <form onSubmit={verify} className="space-y-4">
              <CodeInput value={code} onChange={setCode} allowBackup />
              <p className="text-xs text-muted-foreground">
                Abre Google Authenticator o Microsoft Authenticator. ¿Sin tu teléfono? Usa uno de tus códigos de respaldo.
              </p>
              {error && <p className="text-sm text-[var(--bo-danger)]" role="alert">{error}</p>}
              <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading} disabled={code.length < 6}>
                Verificar
              </Button>
              <button type="button" onClick={() => { setStep("password"); setCode(""); setError(null); }}
                      className="w-full text-xs text-muted-foreground hover:text-foreground">
                ← Usar otra cuenta
              </button>
            </form>
          )}
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground/70">
          Toda actividad en el backoffice queda registrada.
        </p>
      </div>
    </main>
  );
}
