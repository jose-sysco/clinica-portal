"use client";

import { useEffect, useRef, useState } from "react";
import { ShieldCheck } from "lucide-react";
import backofficeApi, { apiError, setStepUpHandler } from "@/lib/backofficeApi";
import { Button, Field, Modal, Textarea } from "./ui";

// Campo para el código de 6 dígitos (o un código de respaldo xxxxx-xxxxx).
export function CodeInput({ value, onChange, autoFocus = true, allowBackup = false, ...props }) {
  return (
    <input
      value={value}
      onChange={(e) => {
        const v = allowBackup ? e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 11)
                              : e.target.value.replace(/\D/g, "").slice(0, 6);
        onChange(v);
      }}
      inputMode={allowBackup ? "text" : "numeric"}
      autoComplete="one-time-code"
      autoFocus={autoFocus}
      placeholder={allowBackup ? "123456 o código de respaldo" : "123456"}
      aria-label="Código de verificación"
      className="h-12 w-full rounded-lg border border-border bg-input px-4 text-center font-mono text-xl tracking-[0.35em] text-foreground placeholder:text-sm placeholder:tracking-normal placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-ring/60"
      {...props}
    />
  );
}

// Diálogo global de reconfirmación (step-up). backofficeApi lo abre cuando la
// API responde step_up_required y reintenta la acción si el código es válido.
export function StepUpDialog() {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const resolver = useRef(null);

  useEffect(() => {
    setStepUpHandler(
      () =>
        new Promise((resolve) => {
          resolver.current = resolve;
          setCode("");
          setError(null);
          setOpen(true);
        })
    );
    return () => setStepUpHandler(null);
  }, []);

  const close = (ok) => {
    setOpen(false);
    resolver.current?.(ok);
    resolver.current = null;
  };

  const submit = async (e) => {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await backofficeApi.post("/api/superadmin/auth/step_up", { code });
      close(true);
    } catch (err) {
      setError(apiError(err, "Código incorrecto"));
      setCode("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && close(false)}
      title="Confirma que eres tú"
      description="Esta acción es sensible. Ingresa el código de tu app de autenticación (vale 5 minutos para otras acciones)."
      width="max-w-sm"
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="flex justify-center">
          <ShieldCheck className="size-10 text-primary" aria-hidden />
        </div>
        <CodeInput value={code} onChange={setCode} allowBackup />
        {error && <p className="text-sm text-[var(--bo-danger)]" role="alert">{error}</p>}
        <Button type="submit" variant="primary" className="w-full" loading={loading} disabled={code.length < 6}>
          Confirmar
        </Button>
      </form>
    </Modal>
  );
}

// Pide el motivo (obligatorio, queda en la bitácora) antes de una acción.
export function ReasonDialog({ open, onOpenChange, title, description, confirmLabel = "Continuar", tone = "primary", onConfirm }) {
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const valid = reason.trim().length >= 10;

  useEffect(() => {
    if (open) setReason(""); // eslint-disable-line react-hooks/set-state-in-effect
  }, [open]);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onConfirm(reason.trim());
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title} description={description}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Motivo" hint="Mínimo 10 caracteres. Queda registrado en la bitácora de auditoría junto con tu usuario y la hora.">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} autoFocus placeholder="Ej.: Ticket #482 — el cliente no puede agendar citas los sábados" />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" variant={tone} loading={loading} disabled={!valid}>{confirmLabel}</Button>
        </div>
      </form>
    </Modal>
  );
}
