"use client";

import { useEffect } from "react";

// Aplica el tema .backoffice a <html> mientras se navega el backoffice, para
// que diálogos y menús (renderizados en portales fuera de este árbol) también
// lo tomen. Se retira al salir hacia el portal de clínicas.
export default function ThemeScope() {
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add("backoffice");
    return () => html.classList.remove("backoffice");
  }, []);
  return null;
}
