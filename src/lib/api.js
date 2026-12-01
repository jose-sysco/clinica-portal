import axios from 'axios'
import Cookies from "@/lib/cookies";
import { clearPortalSession, getImpersonation } from "@/lib/session";

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3010'

// Sesión por cookies httpOnly: el navegador las envía solo (withCredentials).
// "X-Auth-Mode: cookie" le indica a la API que no devuelva tokens en el JSON.
const api = axios.create({
  baseURL:         API_URL,
  withCredentials: true,
  headers:         { 'Content-Type': 'application/json', 'X-Auth-Mode': 'cookie' },
})

// ── Request interceptor ───────────────────────────────────────────────────────
// La clínica activa viaja en X-Organization-Slug (multi-tenant)
api.interceptors.request.use((config) => {
  const slug = Cookies.get('organization_slug')
  if (slug) config.headers['X-Organization-Slug'] = slug
  return config
})

// ── Refresh logic ─────────────────────────────────────────────────────────────
// Renovación silenciosa (la API rota el refresh token en su cookie) y cola de
// requests concurrentes mientras se renueva.

let refreshPromise = null

const clearSession = () => {
  const imp = getImpersonation()
  clearPortalSession()
  // Una sesión de soporte vencida regresa al backoffice
  window.location.href = imp?.return_to || '/login'
}

const refreshSession = () => {
  if (!refreshPromise) {
    // axios "pelado" para no pasar por el interceptor de respuesta
    refreshPromise = axios.post(`${API_URL}/api/v1/auth/refresh`, null, {
      withCredentials: true,
      headers: {
        'Content-Type':        'application/json',
        'X-Auth-Mode':         'cookie',
        'X-Organization-Slug': Cookies.get('organization_slug') || '',
      },
    }).finally(() => { refreshPromise = null })
  }
  return refreshPromise
}

// ── Response interceptor ──────────────────────────────────────────────────────

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config || {}

    // Los 401 de login son errores reales (contraseña incorrecta), no expiración.
    const isAuthEndpoint = /\/auth\/(sign_in|sign_up|refresh)/.test(originalRequest.url || '')

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true
      // Las sesiones de soporte no tienen refresh: al vencer se vuelve al backoffice
      if (getImpersonation()) {
        clearSession()
        return Promise.reject(error)
      }
      try {
        await refreshSession()
        return api(originalRequest)
      } catch (refreshError) {
        clearSession()
        return Promise.reject(refreshError)
      }
    }

    // ── 402: licencia suspendida o trial vencido ──────────────────────────
    if (error.response?.status === 402) {
      const code = error.response?.data?.code
      if (code === 'license_suspended') {
        window.location.href = '/subscription-required?reason=license_suspended'
      } else if (code === 'trial_expired') {
        import('sonner').then(({ toast }) =>
          toast.error('Tu período de prueba ha expirado. Adquiere una suscripción para continuar.')
        )
      } else if (code === 'trial_appointments_limit') {
        import('sonner').then(({ toast }) =>
          toast.error(error.response?.data?.error || 'Límite de citas del período de prueba alcanzado.')
        )
      }
    }

    // ── 429: rate limited ─────────────────────────────────────────────────
    if (error.response?.status === 429) {
      const retryAfter = error.response?.headers?.['retry-after']
      const seconds    = retryAfter ? parseInt(retryAfter, 10) : 60
      const minutes    = Math.ceil(seconds / 60)
      const msg = seconds < 60
        ? `Demasiados intentos. Espera ${seconds} segundos.`
        : `Demasiados intentos. Espera ${minutes} minuto${minutes !== 1 ? 's' : ''}.`

      import('sonner').then(({ toast }) => toast.error(msg))
    }

    return Promise.reject(error)
  }
)

export { API_URL }
export default api
