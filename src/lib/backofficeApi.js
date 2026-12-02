import axios from "axios";
import { clearBackofficeSession } from "@/lib/session";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3010";

// Cliente del backoffice: sesión propia en cookies httpOnly (agendia_sa_*),
// separada de la del portal de clínicas.
const backofficeApi = axios.create({
  baseURL:         API_URL,
  withCredentials: true,
  headers:         { "Content-Type": "application/json", "X-Auth-Mode": "cookie" },
});

// ── Reconfirmación de MFA ("step-up") ────────────────────────────────────────
// Las acciones sensibles responden 403 step_up_required: abrimos el diálogo
// (StepUpDialog lo registra con setStepUpHandler) y reintentamos la acción.
let stepUpHandler = null;
export function setStepUpHandler(fn) {
  stepUpHandler = fn;
}

let refreshPromise = null;
const refreshSession = () => {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_URL}/api/superadmin/auth/refresh`, null, {
        withCredentials: true,
        headers: { "Content-Type": "application/json", "X-Auth-Mode": "cookie" },
      })
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
};

const goToLogin = () => {
  clearBackofficeSession();
  if (!window.location.pathname.startsWith("/backoffice/login")) window.location.href = "/backoffice/login";
};

backofficeApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    const req    = error.config || {};
    const status = error.response?.status;
    const code   = error.response?.data?.code;
    const isAuth = /\/api\/superadmin\/auth\//.test(req.url || "");

    if (status === 401 && !req._retry && !isAuth) {
      req._retry = true;
      try {
        await refreshSession();
        return backofficeApi(req);
      } catch (e) {
        goToLogin();
        return Promise.reject(e);
      }
    }

    if (status === 403 && code === "mfa_setup_required" && !window.location.pathname.startsWith("/backoffice/mfa")) {
      window.location.href = "/backoffice/mfa";
    }

    if (status === 403 && code === "step_up_required" && stepUpHandler && !req._steppedUp) {
      const ok = await stepUpHandler();
      if (ok) {
        req._steppedUp = true;
        return backofficeApi(req);
      }
    }

    if (status === 429) {
      import("sonner").then(({ toast }) => toast.error("Demasiados intentos. Espera unos minutos."));
    }

    return Promise.reject(error);
  }
);

export function apiError(err, fallback = "Ocurrió un error") {
  const d = err?.response?.data;
  return d?.error || (Array.isArray(d?.errors) ? d.errors.join(", ") : null) || fallback;
}

export { API_URL };
export default backofficeApi;
