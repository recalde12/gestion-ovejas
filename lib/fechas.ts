// Fechas como texto YYYY-MM-DD (igual que en la BBDD) para evitar desfases de zona horaria.

export const FECHA_MINIMA = "1995-01-01";

/** Hoy en hora local, como YYYY-MM-DD. */
export function hoyISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function sumarDias(iso: string, dias: number) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const f = new Date(Date.UTC(y, m - 1, d + dias));
  return f.toISOString().slice(0, 10);
}

export function restarAnios(iso: string, anios: number) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${String(Number(y) - anios).padStart(4, "0")}-${m}-${d}`;
}

/** 24/01/2026. Si la fecha está mal escrita se muestra tal cual para que se vea el error. */
export function fmtFecha(iso: string | null | undefined) {
  if (!iso) return "Sin fecha";
  const [y, m, d] = iso.slice(0, iso.indexOf("T") > 0 ? iso.indexOf("T") : undefined).split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function nombreMes(mes: number, corto = false) {
  return (corto ? MESES_CORTOS : MESES)[mes - 1] ?? "";
}

/** "diciembre 2026" */
export function mesAnio(iso: string | null | undefined) {
  if (!iso) return "Sin fecha";
  const [y, m] = iso.split("-");
  return `${nombreMes(Number(m))} ${y}`;
}

/** Días entre dos fechas ISO (b - a). */
export function diasEntre(a: string, b: string) {
  const fa = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
  const fb = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
  return Math.round((fb - fa) / 86400000);
}

/** Edad exacta en años cumplidos (o null si no hay fecha válida). */
export function edadAnios(iso: string | null | undefined, hoy = hoyISO()) {
  if (!iso || !esFechaValida(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const [hy, hm, hd] = hoy.split("-").map(Number);
  let edad = hy - y;
  if (hm < m || (hm === m && hd < d)) edad--;
  return edad;
}

/** "3 años", "8 meses", "12 días" */
export function edadTexto(iso: string | null | undefined, hoy = hoyISO()) {
  if (!iso || !esFechaValida(iso)) return "—";
  const anios = edadAnios(iso, hoy) ?? 0;
  if (anios >= 1) return `${anios} ${anios === 1 ? "año" : "años"}`;
  const dias = diasEntre(iso, hoy);
  if (dias < 0) return "—";
  if (dias < 60) return `${dias} ${dias === 1 ? "día" : "días"}`;
  const meses = Math.floor(dias / 30.44);
  return `${meses} meses`;
}

export function esFechaValida(iso: string) {
  return /^\d{4}-\d{2}-\d{2}/.test(iso) && !Number.isNaN(Date.parse(iso.slice(0, 10)));
}

/** Devuelve un mensaje de error o null si la fecha es razonable (no futura, no absurda). */
export function validarFecha(iso: string | null | undefined, { min = FECHA_MINIMA, obligatoria = true } = {}) {
  if (!iso) return obligatoria ? "Pon una fecha" : null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !esFechaValida(iso)) return "La fecha no es válida";
  if (iso > hoyISO()) return "La fecha no puede ser futura";
  if (iso < min) return `La fecha no puede ser anterior a ${fmtFecha(min)}`;
  return null;
}

export function anioDe(iso: string | null | undefined) {
  return iso ? iso.slice(0, 4) : "";
}

/** Lunes de la semana de una fecha. */
export function lunesDe(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const diaSemana = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // 0 = lunes
  return sumarDias(iso, -diaSemana);
}

/** "22–28 mar 2027" · "29 mar – 4 abr 2027" */
export function rangoSemana(lunes: string) {
  const fin = sumarDias(lunes, 6);
  const [ya, ma, da] = lunes.split("-").map(Number);
  const [yb, mb, db] = fin.split("-").map(Number);
  if (ma === mb) return `${da}–${db} ${nombreMes(ma, true)} ${ya}`;
  return `${da} ${nombreMes(ma, true)}${ya !== yb ? ` ${ya}` : ""} – ${db} ${nombreMes(mb, true)} ${yb}`;
}

/** "Esta semana", "En 3 semanas", "Hace 2 semanas" */
export function semanasHasta(lunes: string, hoy = hoyISO()) {
  const n = Math.round(diasEntre(lunesDe(hoy), lunes) / 7);
  if (n === 0) return "Esta semana";
  if (n === 1) return "La semana que viene";
  if (n === -1) return "La semana pasada";
  return n > 0 ? `En ${n} semanas` : `Hace ${-n} semanas`;
}
