"use client";

import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import backofficeApi from "@/lib/backofficeApi";
import { Button } from "./ui";

// Descarga un CSV del backoffice (GET /api/superadmin/exports/:kind) con los
// filtros actuales de la pantalla. Cada exportación queda en la auditoría.
export function CsvButton({ kind, params = {}, label = "CSV", size = "md" }) {
  const [loading, setLoading] = useState(false);

  const download = async () => {
    setLoading(true);
    try {
      const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined));
      const res = await backofficeApi.get(`/api/superadmin/exports/${kind}`, { params: clean, responseType: "blob" });
      const name = res.headers["content-disposition"]?.match(/filename="?([^";]+)"?/)?.[1]
        || `agendia_${kind}_${new Date().toISOString().slice(0, 10)}.csv`;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(res.data);
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (err) {
      let msg = "No se pudo exportar";
      try { msg = JSON.parse(await err.response.data.text()).error || msg; } catch { /* sin detalle */ }
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button size={size} onClick={download} loading={loading} title="Descargar en CSV (Excel)">
      {!loading && <FileSpreadsheet className="size-4" aria-hidden />} {label}
    </Button>
  );
}
