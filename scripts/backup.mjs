// Backup de todas las tablas de Supabase a JSON (una carpeta por backup).
//
// Uso:  node scripts/backup.mjs [carpeta_destino]
//
// Lee NEXT_PUBLIC_SUPABASE_URL y la clave de .env.local. Si existe
// SUPABASE_SERVICE_ROLE_KEY (en .env.local o en el entorno) la usa, porque
// cuando la seguridad RLS está activada la clave pública ya no puede leer nada.
// La clave de servicio NUNCA debe ponerse en Vercel ni con prefijo NEXT_PUBLIC_.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function leerEnv() {
  const env = { ...process.env };
  const fichero = path.join(raiz, ".env.local");
  if (fs.existsSync(fichero)) {
    for (const linea of fs.readFileSync(fichero, "utf8").split(/\r?\n/)) {
      const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
  return env;
}

const env = leerEnv();
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const clave = env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !clave) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o la clave en .env.local");
  process.exit(1);
}

const sello = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const destino = path.resolve(process.argv[2] || path.join(raiz, "..", "backups", sello));
fs.mkdirSync(destino, { recursive: true });

const cabeceras = { apikey: clave, Authorization: `Bearer ${clave}` };

// 1. Esquema expuesto por la API (tablas y columnas). Supabase solo lo sirve
//    con la clave de servicio; con la pública usamos la lista de tablas conocidas.
const TABLAS_CONOCIDAS = ["madres", "crias", "incidencias", "partos_incidencias", "machos", "leche_recogidas", "tratamientos", "miembros"];
let tablas = TABLAS_CONOCIDAS;
const resEsquema = await fetch(`${url}/rest/v1/`, { headers: { ...cabeceras, Accept: "application/openapi+json" } });
if (resEsquema.ok) {
  const esquema = await resEsquema.json();
  fs.writeFileSync(path.join(destino, "_esquema_openapi.json"), JSON.stringify(esquema, null, 2));
  tablas = Object.keys(esquema.definitions || {}).sort();
} else {
  console.warn(`(Sin acceso al esquema con esta clave: se copian las tablas conocidas: ${TABLAS_CONOCIDAS.join(", ")})
`);
}
const resumen = { fecha: new Date().toISOString(), origen: url, clave_usada: env.SUPABASE_SERVICE_ROLE_KEY ? "service_role" : "anon", tablas: {} };

// 2. Datos de cada tabla, por páginas de 1000 filas
const PAGINA = 1000;
async function pedirPagina(tabla, desde, conOrden) {
  return fetch(`${url}/rest/v1/${encodeURIComponent(tabla)}?select=*${conOrden ? "&order=id.asc" : ""}`, {
    headers: { ...cabeceras, Range: `${desde}-${desde + PAGINA - 1}`, "Range-Unit": "items", Prefer: "count=exact" },
  });
}

for (const tabla of tablas) {
  const filas = [];
  let total = null;
  let conOrden = true;
  let fallo = null;
  for (let desde = 0; ; desde += PAGINA) {
    let res = await pedirPagina(tabla, desde, conOrden);
    if (res.status === 400 && conOrden && desde === 0) {
      conOrden = false; // la tabla no tiene columna id
      res = await pedirPagina(tabla, desde, conOrden);
    }
    if (!res.ok) {
      fallo = `${res.status} ${await res.text()}`;
      break;
    }
    const lote = await res.json();
    const rango = res.headers.get("content-range"); // p.ej. 0-999/1234
    if (rango && rango.includes("/")) total = Number(rango.split("/")[1]);
    filas.push(...lote);
    if (lote.length < PAGINA) break;
  }
  if (fallo) {
    resumen.tablas[tabla] = { error: fallo };
    console.log(`--  ${tabla}: no se pudo leer (${fallo.slice(0, 80)})`);
    continue;
  }
  fs.writeFileSync(path.join(destino, `${tabla}.json`), JSON.stringify(filas, null, 2));
  const ok = total === null || total === filas.length;
  resumen.tablas[tabla] = { filas: filas.length, total_en_bbdd: total, completo: ok };
  console.log(`${ok ? "OK " : "!! "} ${tabla}: ${filas.length} filas${total !== null ? ` (en BBDD: ${total})` : ""}`);
}

fs.writeFileSync(path.join(destino, "_resumen.json"), JSON.stringify(resumen, null, 2));

// "miembros" no existe hasta aplicar 02_seguridad_login.sql, y la clave pública nunca puede leerla.
const incompletas = Object.entries(resumen.tablas)
  .filter(([tabla, r]) => tabla !== "miembros" && !r.completo)
  .map(([tabla]) => tabla);
if (incompletas.length) {
  console.error(`\nBACKUP INCOMPLETO: no se han copiado bien ${incompletas.join(", ")}.`);
  if (!env.SUPABASE_SERVICE_ROLE_KEY) console.error("Con la seguridad activada hace falta SUPABASE_SERVICE_ROLE_KEY en .env.local.");
  process.exitCode = 1;
} else {
  console.log(`\nBackup guardado en: ${destino}`);
}
