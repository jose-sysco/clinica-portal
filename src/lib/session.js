import Cookies from "@/lib/cookies";

// Los tokens de sesión viven en cookies httpOnly del dominio de la API:
// JavaScript no puede leerlos (un XSS no puede robarlos).
//
// En el dominio del portal sólo guardamos indicadores SIN valor secreto, que
// usa el middleware para redirigir antes de renderizar:
//   agendia_session    -> hay sesión del portal de clínicas
//   agendia_bo_session -> hay sesión del backoffice
//   organization_slug  -> clínica activa (va en el header X-Organization-Slug)
//   impersonating      -> sesión de soporte ("entrar como cliente")
// Si alguien los falsifica, la API igualmente responde 401.

export const PORTAL_HINT = "agendia_session";
export const BACKOFFICE_HINT = "agendia_bo_session";

export function markPortalSession(slug, { days = 30 } = {}) {
  Cookies.set(PORTAL_HINT, "1", { expires: days });
  if (slug) Cookies.set("organization_slug", slug, { expires: days });
}

export function clearPortalSession() {
  Cookies.remove(PORTAL_HINT);
  Cookies.remove("organization_slug");
  Cookies.remove("impersonating");
  // Restos del esquema anterior (tokens legibles por JS)
  Cookies.remove("token");
  Cookies.remove("refresh_token");
  Cookies.remove("sa_token");
  Cookies.remove("sa_refresh_token");
}

export function markBackofficeSession() {
  Cookies.set(BACKOFFICE_HINT, "1", { expires: 0.5 }); // 12 h, igual que la sesión máxima
}

export function clearBackofficeSession() {
  Cookies.remove(BACKOFFICE_HINT);
}

export function getImpersonation() {
  try {
    const raw = Cookies.get("impersonating");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// Tras POST /api/superadmin/organizations/:id/impersonate (que deja la cookie
// httpOnly de la sesión de soporte en la API), prepara el portal y entra.
export function startImpersonation({ organization_slug, organization_name, expires_at }, returnTo) {
  const safeReturn = typeof returnTo === "string" && returnTo.startsWith("/backoffice") ? returnTo : "/backoffice";
  const days = Math.max((new Date(expires_at) - Date.now()) / 86400000, 0.001);
  Cookies.set(PORTAL_HINT, "1", { expires: days });
  Cookies.set("organization_slug", organization_slug, { expires: days });
  Cookies.set("impersonating", JSON.stringify({ org_name: organization_name, expires_at, return_to: safeReturn }),
              { expires: days });
  window.location.href = "/dashboard";
}
