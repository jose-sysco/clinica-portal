import { headers } from "next/headers";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import ThemeScope from "@/components/backoffice/ThemeScope";

export const metadata = {
  title: "Agendia · Backoffice",
  robots: { index: false, follow: false },
};

// Se renderiza en cada visita (no estático) para que Next.js aplique el nonce
// de la CSP estricta (ver middleware) a sus scripts y al de next-themes.
export default async function BackofficeRootLayout({ children }) {
  const nonce = (await headers()).get("x-nonce") || undefined;
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange nonce={nonce}>
      <div className="backoffice min-h-screen bg-background text-foreground">
        <ThemeScope />
        {children}
      </div>
    </NextThemesProvider>
  );
}
