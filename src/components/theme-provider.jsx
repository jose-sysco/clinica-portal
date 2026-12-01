"use client";

import { usePathname } from "next/navigation";
import { ThemeProvider as NextThemesProvider } from "next-themes";

export function ThemeProvider({ children, ...props }) {
  const pathname = usePathname();

  // El backoffice tiene tema oscuro fijo (.backoffice) y una CSP estricta con
  // nonce: el script inline que inyecta next-themes no lleva nonce y sería
  // bloqueado, así que ahí no se monta.
  if (pathname?.startsWith("/backoffice")) return children;

  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      {...props}
    >
      {children}
    </NextThemesProvider>
  );
}
