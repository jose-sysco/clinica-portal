"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity, BadgeDollarSign, Briefcase, ClipboardList, Gauge, KeyRound, LayoutDashboard,
  LogOut, Mail, Megaphone, Menu, Receipt, ScrollText, Search, UserSearch, Users, X,
} from "lucide-react";
import { toast } from "sonner";
import backofficeApi from "@/lib/backofficeApi";
import { clearBackofficeSession } from "@/lib/session";
import { StepUpDialog } from "@/components/backoffice/security";
import { Loading, ROLE_LABEL } from "@/components/backoffice/ui";
import { MeContext } from "@/components/backoffice/MeContext";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

const NAV = [
  { group: "Clientes", items: [
    { href: "/backoffice",          label: "Inicio",   icon: LayoutDashboard, roles: "all", exact: true },
    { href: "/backoffice/clientes", label: "Clientes", icon: Users,           roles: "all" },
    { href: "/backoffice/tareas",   label: "Tareas",   icon: ClipboardList,   roles: "all" },
    { href: "/backoffice/usuarios", label: "Usuarios", icon: UserSearch,      roles: ["owner", "support"] },
  ]},
  { group: "Negocio", items: [
    { href: "/backoffice/cobros",            label: "Cobros",     icon: Receipt,         roles: ["owner", "finance"] },
    { href: "/backoffice/ventas",            label: "Vendedores", icon: Briefcase,       roles: ["owner", "finance"], exact: true },
    { href: "/backoffice/ventas/comisiones", label: "Comisiones", icon: BadgeDollarSign, roles: ["owner", "finance", "sales"] },
    { href: "/backoffice/planes",            label: "Planes",     icon: Gauge,           roles: ["owner"] },
  ]},
  { group: "Operación", items: [
    { href: "/backoffice/plataforma", label: "Plataforma", icon: Activity,   roles: ["owner", "support"] },
    { href: "/backoffice/correos",    label: "Correos",    icon: Mail,       roles: ["owner", "support"] },
    { href: "/backoffice/anuncios",   label: "Avisos",     icon: Megaphone,  roles: ["owner", "support"] },
    { href: "/backoffice/auditoria",  label: "Auditoría",  icon: ScrollText, roles: ["owner"] },
    { href: "/backoffice/equipo",     label: "Equipo",     icon: KeyRound,   roles: ["owner"] },
  ]},
];

function QuickSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (q.trim()) router.push(`/backoffice/clientes?q=${encodeURIComponent(q.trim())}`); }}
      className="relative hidden md:block w-72"
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar cliente…"
        aria-label="Buscar cliente"
        className="h-9 w-full rounded-lg border border-border bg-input pl-9 pr-3 text-sm placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-ring/60"
      />
    </form>
  );
}

export default function BackofficePanelLayout({ children }) {
  const pathname = usePathname();
  const [me, setMe] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    backofficeApi.get("/api/superadmin/me").then(({ data }) => {
      if (!data.mfa_session) { window.location.href = "/backoffice/mfa"; return; }
      setMe(data);
    }).catch(() => {});

    const remaining = sessionStorage.getItem("bo_backup_notice");
    if (remaining !== null) {
      sessionStorage.removeItem("bo_backup_notice");
      toast.warning(`Usaste un código de respaldo. Te quedan ${remaining}. Genera nuevos en "Mi cuenta".`);
    }
  }, []);

  useEffect(() => { setMobileOpen(false); }, [pathname]); // eslint-disable-line react-hooks/set-state-in-effect

  const nav = useMemo(() => {
    if (!me) return [];
    const role = me.backoffice_role;
    return NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.roles === "all" || i.roles.includes(role)) }))
              .filter((g) => g.items.length);
  }, [me]);

  const signOut = async () => {
    try { await backofficeApi.delete("/api/superadmin/auth/sign_out"); } catch { /* ya vencida */ }
    clearBackofficeSession();
    window.location.href = "/backoffice/login";
  };

  if (!me) return <Loading label="Verificando sesión…" />;

  const isActive = (item) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));

  const sidebar = (
    <nav className="flex h-full flex-col" aria-label="Backoffice">
      <div className="flex h-14 items-center gap-2.5 px-5 border-b border-sidebar-border">
        <div className="grid size-7 place-items-center rounded-md bg-primary text-xs font-bold text-primary-foreground">A</div>
        <div className="leading-tight">
          <p className="text-sm font-semibold text-foreground">Agendia</p>
          <p className="text-[11px] text-muted-foreground">Backoffice</p>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {nav.map((g) => (
          <div key={g.group}>
            <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">{g.group}</p>
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
                        active ? "bg-sidebar-accent text-foreground font-medium" : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-foreground"
                      )}
                    >
                      <Icon className={cn("size-4", active ? "text-primary" : "text-muted-foreground")} aria-hidden />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-sidebar-border p-3">
        <Link href="/backoffice/cuenta" className="flex items-center gap-2.5 rounded-md px-2 py-2 hover:bg-sidebar-accent/60">
          <div className="grid size-8 place-items-center rounded-full bg-secondary text-xs font-semibold">
            {me.full_name?.split(" ").map((p) => p[0]).slice(0, 2).join("")}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm text-foreground">{me.full_name}</p>
            <p className="text-[11px] text-muted-foreground">{ROLE_LABEL[me.backoffice_role] || me.backoffice_role}</p>
          </div>
        </Link>
        <button onClick={signOut} className="mt-1 flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground">
          <LogOut className="size-4" aria-hidden /> Cerrar sesión
        </button>
      </div>
    </nav>
  );

  return (
    <MeContext.Provider value={me}>
      <div className="flex min-h-screen">
        <aside className="hidden lg:block w-60 shrink-0 border-r border-sidebar-border bg-sidebar sticky top-0 h-screen">{sidebar}</aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-64 bg-sidebar border-r border-sidebar-border">
              <button onClick={() => setMobileOpen(false)} className="absolute right-3 top-4 p-1 text-muted-foreground" aria-label="Cerrar menú">
                <X className="size-4" />
              </button>
              {sidebar}
            </aside>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur lg:px-8">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden p-1.5 text-muted-foreground" aria-label="Abrir menú">
              <Menu className="size-5" />
            </button>
            <QuickSearch />
            <div className="ml-auto flex items-center gap-3 text-xs text-muted-foreground">
              <span className="hidden sm:flex items-center gap-2">
                <span className="size-2 rounded-full bg-[var(--bo-success)]" aria-hidden />
                Sesión protegida con verificación en dos pasos
              </span>
              <ThemeToggle />
            </div>
          </header>
          <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
        </div>
      </div>
      <StepUpDialog />
    </MeContext.Provider>
  );
}
