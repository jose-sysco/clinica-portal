"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Info, Megaphone, X } from "lucide-react";
import api from "@/lib/api";

// Avisos del equipo Agendia (mantenimientos, novedades) publicados desde el
// backoffice. Los que se pueden cerrar se recuerdan por aviso en este navegador.
const STORAGE_KEY = "agendia_dismissed_announcements";

const STYLES = {
  info:     { Icon: Info,          cls: "bg-blue-50 text-blue-900 border-blue-200 dark:bg-blue-950/40 dark:text-blue-100 dark:border-blue-900" },
  warning:  { Icon: Megaphone,     cls: "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:border-amber-900" },
  critical: { Icon: AlertTriangle, cls: "bg-red-50 text-red-900 border-red-200 dark:bg-red-950/40 dark:text-red-100 dark:border-red-900" },
};

const readDismissed = () => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; }
};

export default function AnnouncementsBanner() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    api.get("/api/v1/announcements")
      .then(({ data }) => {
        const dismissed = readDismissed();
        setItems((data.data || []).filter((a) => !(a.dismissible && dismissed.includes(a.id))));
      })
      .catch(() => {});
  }, []);

  const dismiss = (id) => {
    const next = [...readDismissed(), id].slice(-50);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setItems((list) => list.filter((a) => a.id !== id));
  };

  if (!items.length) return null;

  return (
    <div className="space-y-px">
      {items.map((a) => {
        const { Icon, cls } = STYLES[a.level] || STYLES.info;
        return (
          <div key={a.id} role={a.level === "critical" ? "alert" : "status"} className={`flex items-start gap-3 border-b px-5 py-2.5 text-sm lg:px-8 ${cls}`}>
            <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{a.title}</p>
              {a.body && <p className="mt-0.5 whitespace-pre-line opacity-90">{a.body}</p>}
            </div>
            {a.dismissible && (
              <button onClick={() => dismiss(a.id)} aria-label="Cerrar aviso" className="rounded p-1 opacity-70 hover:opacity-100">
                <X className="size-4" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
