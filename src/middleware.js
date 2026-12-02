import { NextResponse } from "next/server";

// Redirecciones rápidas según los indicadores de sesión (ver src/lib/session.js).
// No son la barrera de seguridad: la API valida las cookies httpOnly en cada
// request. Sólo evitan mostrar pantallas protegidas a quien no tiene sesión.

const PORTAL_PUBLIC = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/subscription-required",
  "/reservas",
  "/recetas",
];

const BACKOFFICE_PUBLIC = ["/backoffice/login"];

const isDev = process.env.NODE_ENV !== "production";
const API_ORIGIN = new URL(process.env.NEXT_PUBLIC_API_URL || "http://localhost:3010").origin;

// CSP estricta del backoffice: sólo se ejecutan scripts con el nonce de esta
// respuesta (Next.js lo aplica a los suyos). Un script inyectado por XSS no
// tiene el nonce y el navegador lo bloquea.
function backofficeCsp(nonce) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' ${API_ORIGIN}${isDev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

function withBackofficeCsp(request) {
  const nonce = btoa(crypto.randomUUID());
  const csp = backofficeCsp(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export function middleware(request) {
  const { pathname } = request.nextUrl;
  const redirect = (path) => NextResponse.redirect(new URL(path, request.url));

  // El panel anterior se reemplazó por el backoffice
  if (pathname === "/superadmin" || pathname.startsWith("/superadmin/")) {
    return redirect("/backoffice");
  }

  // ── Backoffice ───────────────────────────────────────────────────────────
  if (pathname === "/backoffice" || pathname.startsWith("/backoffice/")) {
    const hasSession = request.cookies.has("agendia_bo_session");
    const isPublic   = BACKOFFICE_PUBLIC.some((r) => pathname.startsWith(r));

    if (!hasSession && !isPublic) return redirect("/backoffice/login");
    if (hasSession && isPublic)   return redirect("/backoffice");
    return withBackofficeCsp(request);
  }

  // ── Portal de clínicas ───────────────────────────────────────────────────
  const hasSession = request.cookies.has("agendia_session");
  const isPublic   = PORTAL_PUBLIC.some((r) => pathname.startsWith(r));

  if (!hasSession && !isPublic && pathname !== "/") return redirect("/login");
  if (hasSession && ["/login", "/register"].some((r) => pathname.startsWith(r))) return redirect("/dashboard");

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|manual-usuario.html|capturas|.*\\.(?:png|jpg|svg|ico|webp)$).*)",
  ],
};
