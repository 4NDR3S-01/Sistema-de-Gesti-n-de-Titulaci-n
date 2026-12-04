import type { NextConfig } from "next";

/** Cabeceras de seguridad para todas las respuestas. */
const securityHeaders = [
  // Nadie puede incrustar el sistema en un iframe (clickjacking).
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "geolocation=(), microphone=(), payment=(), usb=()" },
  // HSTS solo en producción: en desarrollo se usa http://localhost.
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  experimental: {
    serverActions: {
      // Formato PAT escaneado (máx. 5 MB) más el margen del multipart.
      bodySizeLimit: "6mb",
    },
  },
  // Permite abrir el servidor de desarrollo desde otros equipos de la red
  // (por ejemplo, un celular): DEV_ALLOWED_ORIGINS=192.168.1.20,mi-pc.local
  allowedDevOrigins: process.env.DEV_ALLOWED_ORIGINS?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  // La plantilla Word de la convocatoria se lee del disco: que viaje con la ruta al publicar.
  outputFileTracingIncludes: {
    "/api/v1/tribunals/*/convocatoria": ["./src/lib/templates/convocatoria-defensa.docx"],
  },
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // El formato PDF y el escaneado se muestran en el visor del propio sistema: solo se
        // pueden incrustar desde el mismo sitio (el resto sigue sin poder incrustarse).
        source: "/api/pat/:id/:document(pdf|escaneado)",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      {
        // El APK se descarga como archivo y Android lo reconoce como instalable.
        source: "/downloads/:file*.apk",
        headers: [
          { key: "Content-Type", value: "application/vnd.android.package-archive" },
          { key: "Content-Disposition", value: "attachment" },
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
};

export default nextConfig;
