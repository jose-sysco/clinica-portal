import JsCookie from "js-cookie";

// Instancia única de js-cookie con atributos seguros por defecto.
// Todas las cookies de sesión (token, refresh_token, sa_*, etc.) deben
// escribirse con este módulo, nunca importando "js-cookie" directamente.
//  - secure: sólo se envían por HTTPS (en localhost http queda desactivado)
//  - sameSite Strict: no viajan en peticiones iniciadas desde otros sitios
const secure =
  typeof window !== "undefined" && window.location.protocol === "https:";

const Cookies = JsCookie.withAttributes({ secure, sameSite: "Strict", path: "/" });

export default Cookies;
