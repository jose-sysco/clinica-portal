"use client";

import { createContext, useContext } from "react";

// Usuario del backoffice en sesión (GET /api/superadmin/me).
export const MeContext = createContext(null);
export const useBackofficeUser = () => useContext(MeContext);

// Roles internos con acceso a una sección.
export const can = (me, ...roles) => !!me && roles.includes(me.backoffice_role);
