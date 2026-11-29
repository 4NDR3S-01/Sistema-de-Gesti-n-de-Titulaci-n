// Contraseña de prueba para todos los usuarios de la base desechable e2e (solo local).
import { createRequire } from "node:module";
const require = createRequire(process.argv[2] + "/package.json");
const pg = require("pg"); const bcrypt = require("bcryptjs");
const c = new pg.Client({ host: "localhost", user: "postgres", password: "postgres", database: "sistema_titulacion_e2e" });
await c.connect();
const r = await c.query("UPDATE users SET password_hash = $1 RETURNING email", [await bcrypt.hash(process.argv[3], 10)]);
console.log(r.rows.map((x) => x.email).join(", "));
await c.end();
