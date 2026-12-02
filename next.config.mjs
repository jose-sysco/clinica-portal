const isDev = process.env.NODE_ENV !== "production";
const API_ORIGIN = new URL(process.env.NEXT_PUBLIC_API_URL || "http://localhost:3010").origin;
// Archivos (logos, adjuntos) servidos desde Supabase Storage con URLs firmadas:
// el portal los descarga con fetch (p. ej. el logo para los PDF de recibos).
// Las URLs firmadas usan el host del endpoint S3 (<proyecto>.storage.supabase.co).
const STORAGE_ORIGIN = new URL(process.env.NEXT_PUBLIC_STORAGE_ORIGIN || "https://jzxymuminlzbmpbyczqz.storage.supabase.co").origin;

// CSP base del portal de clínicas: sólo se ejecutan scripts propios y el
// navegador sólo puede hablar con la API (un XSS no puede cargar código de
// otro dominio ni enviar datos a un servidor ajeno). Admite scripts inline
// porque las páginas son estáticas (un nonce exigiría renderizar cada visita
// en el servidor). El backoffice usa una CSP estricta con nonce (middleware).
const portalCsp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https:${isDev ? " http://localhost:*" : ""}`,
  "font-src 'self' data:",
  `connect-src 'self' ${API_ORIGIN} ${STORAGE_ORIGIN}${isDev ? " ws: http://localhost:*" : ""}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

// Cabeceras de seguridad aplicadas a todas las respuestas (Vercel y Docker).
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

// El portal no debe incrustarse en iframes de terceros (clickjacking). Las
// páginas públicas de reservas sí, por si una clínica las incrusta en su web.
// Next.js conserva una sola cabecera por nombre, así que la CSP completa se
// arma por tipo de ruta.
const noFramingCsp = `${portalCsp}; frame-ancestors 'none'`;

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Genera imagen Docker mínima (sólo los archivos necesarios para producción)
  output: "standalone",
  poweredByHeader: false,

  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Portal (todo menos backoffice y reservas): CSP base + sin iframes
      { source: "/((?!backoffice|reservas).*)", headers: [
        { key: "Content-Security-Policy", value: noFramingCsp },
        { key: "X-Frame-Options", value: "DENY" },
      ] },
      // Reservas públicas: CSP base, se pueden incrustar
      { source: "/reservas", headers: [{ key: "Content-Security-Policy", value: portalCsp }] },
      { source: "/reservas/:path*", headers: [{ key: "Content-Security-Policy", value: portalCsp }] },
      // Backoffice: la CSP estricta con nonce la pone el middleware
      { source: "/backoffice/:path*", headers: [{ key: "X-Frame-Options", value: "DENY" }] },
    ];
  },
};

export default nextConfig;
