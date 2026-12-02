// Compatibilidad: las pantallas heredadas del panel superadmin importan este
// módulo. Ahora usa la sesión segura del backoffice (cookies httpOnly + MFA).
export { default } from "./backofficeApi";
