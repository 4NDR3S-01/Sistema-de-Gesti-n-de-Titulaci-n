/**
 * Configuración de conexión compartida por los scripts de base de datos.
 * Con DATABASE_URL (Neon, Vercel Postgres…) se usa esa cadena; si no, las
 * variables DB_* de siempre.
 */
// Se lee al llamar (no al importar): los scripts cargan .env después de sus imports.
// Para DDL y migraciones se prefiere la conexión directa (sin pooler) si existe.
const connectionString = () => process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

export const usesConnectionString = () => Boolean(connectionString());

export function pgConfig(database) {
  if (usesConnectionString()) return { connectionString: connectionString() };
  return {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "postgres",
    database: database ?? process.env.DB_NAME ?? "sistema_titulacion",
    ssl:
      process.env.DB_SSL === "true"
        ? { rejectUnauthorized: process.env.DB_SSL_ALLOW_SELF_SIGNED !== "true" }
        : false,
  };
}
