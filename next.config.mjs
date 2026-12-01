// Cabeceras de seguridad aplicadas a todas las respuestas (Vercel y Docker).
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

// El portal no debe incrustarse en iframes de terceros (clickjacking).
// Las páginas públicas de reservas quedan permitidas por si una clínica las
// incrusta en su propio sitio web.
const noFraming = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Genera imagen Docker mínima (sólo los archivos necesarios para producción)
  output: "standalone",
  poweredByHeader: false,

  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/((?!reservas).*)", headers: noFraming },
    ];
  },
};

export default nextConfig;
