"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ClipboardList } from "lucide-react";
import { toast } from "sonner";
import backofficeApi, { apiError } from "@/lib/backofficeApi";
import { Card, Empty, Loading, PageHeader, formatDate, timeAgo } from "@/components/backoffice/ui";
import { cn } from "@/lib/utils";

export default function TasksPage() {
  const [tasks, setTasks] = useState(null);

  const load = () => backofficeApi.get("/api/superadmin/tasks").then(({ data }) => setTasks(data.data)).catch((e) => toast.error(apiError(e)));
  useEffect(() => { load(); }, []);

  const complete = async (t) => {
    try {
      await backofficeApi.patch(`/api/superadmin/customers/${t.organization_id}/notes/${t.id}`, { completed: true });
      setTasks((list) => list.filter((x) => x.id !== t.id));
      toast.success("Tarea completada");
    } catch (e) { toast.error(apiError(e)); }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHeader title="Tareas" subtitle="Pendientes del equipo en todos los clientes. Se crean desde la ficha de cada cliente." />
      <Card padded={false}>
        {!tasks ? <Loading /> : tasks.length === 0 ? <Empty icon={ClipboardList} title="Sin tareas pendientes" /> : (
          <ul className="divide-y divide-border/60">
            {tasks.map((t) => {
              const overdue = t.due_on && t.due_on < today;
              return (
                <li key={t.id} className="flex items-start gap-3 px-5 py-3">
                  <button onClick={() => complete(t)} aria-label="Completar" className="mt-0.5 grid size-4 place-items-center rounded border border-muted-foreground/50 hover:border-[var(--bo-success)]">
                    <Check className="size-3 opacity-0 hover:opacity-100" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground whitespace-pre-wrap">{t.body}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      <Link href={`/backoffice/clientes/${t.organization_id}`} className="hover:text-foreground hover:underline">{t.organization_name}</Link>
                      {" · "}{t.author} · {timeAgo(t.created_at)}
                    </p>
                  </div>
                  <span className={cn("shrink-0 text-xs tabular-nums", overdue ? "text-[var(--bo-danger)]" : "text-muted-foreground")}>
                    {t.due_on ? `${overdue ? "Venció" : "Para"} ${formatDate(t.due_on, { day: "numeric", month: "short" })}` : "Sin fecha"}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
