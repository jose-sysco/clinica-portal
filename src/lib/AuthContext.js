'use client'

import { createContext, useContext, useState, useEffect } from "react"
import Cookies from "@/lib/cookies";
import api from "./api"
import { PORTAL_HINT, markPortalSession, clearPortalSession, getImpersonation } from "./session"

const AuthContext = createContext({})

export function AuthProvider({ children }) {
  const [user,          setUser]          = useState(null)
  const [organization,  setOrganization]  = useState(null)
  const [impersonation, setImpersonation] = useState(null)
  const [loading,       setLoading]       = useState(true)

  const fetchMe = async () => {
    try {
      const response = await api.get('/api/v1/me')
      setUser(response.data)
      setOrganization(response.data.organization)
      setImpersonation(response.data.impersonation || null)
    } catch {
      // Si /me falla (401 + refresh fallido), api.js ya limpió la sesión y
      // redirigió. Sólo limpiamos el estado.
      setUser(null)
      setOrganization(null)
      setImpersonation(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // La sesión real está en una cookie httpOnly (no visible desde JS):
    // el indicador sólo evita una llamada inútil cuando no hay sesión.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (Cookies.get(PORTAL_HINT) && Cookies.get('organization_slug')) fetchMe()
    else setLoading(false)
  }, [])

  const login = async (slug, email, password) => {
    const response = await api.post('/api/v1/auth/sign_in',
      { user: { email, password } },
      { headers: { 'X-Organization-Slug': slug } }
    )

    markPortalSession(slug)
    setUser(response.data.user)
    setOrganization(response.data.organization)
    setImpersonation(null)

    return response.data
  }

  const logout = async () => {
    const imp = getImpersonation()
    try {
      await api.delete('/api/v1/auth/sign_out')
    } catch {
      // Aunque falle (sesión ya vencida), limpiamos localmente
    } finally {
      clearPortalSession()
      setUser(null)
      setOrganization(null)
      setImpersonation(null)
      window.location.href = imp?.return_to || '/login'
    }
  }

  return (
    <AuthContext.Provider value={{ user, organization, impersonation, loading, login, logout, fetchMe }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
