import {
  EDAD_AVISO,
  EDAD_DESVIEJE,
  MESES_SIN_PARIR_AVISO,
  TIPOS_NO_SANITARIOS,
  VALOR_RECRIA_EUROS,
  normalizarTipo,
  type Tono,
} from "./config";
import { diasEntre, edadAnios, hoyISO } from "./fechas";
import type { Cria, Incidencia, Madre } from "./tipos";

export type ResumenMadre = {
  madre: Madre;
  edad: number | null;
  crias: Cria[];
  /** Partos = fechas de nacimiento distintas (unos gemelos cuentan como 1 parto). */
  partos: number;
  ultimoParto: string | null;
  vendidas: number;
  ingresos: number;
  recrias: number;
  bajas: number;
  enFinca: number;
  /** Regaladas o que ya no están sin saber por qué. */
  otras: number;
  valorRecria: number;
  totalGenerado: number;
  /** % de crías que no han muerto (null si no tiene crías). */
  supervivencia: number | null;
  incidencias: Incidencia[];
  problemasSalud: number;
  ultimaIncidencia: Incidencia | null;
};

export function resumirMadre(madre: Madre, crias: Cria[], incidencias: Incidencia[], hoy = hoyISO()): ResumenMadre {
  const fechas = new Set(crias.map((c) => c.fecha_nacimiento?.slice(0, 10)));
  const ultimoParto = [...fechas].filter(Boolean).sort().at(-1) ?? null;
  let ingresos = 0;
  let vendidas = 0;
  let recrias = 0;
  let bajas = 0;
  let enFinca = 0;
  let otras = 0;
  for (const c of crias) {
    if (c.destino === "Venta") {
      vendidas++;
      ingresos += Number(c.precio_venta) || 0;
    } else if (c.destino === "Recria") recrias++;
    else if (c.destino === "Baja") bajas++;
    else if (!c.destino) enFinca++;
    else otras++;
  }
  const valorRecria = recrias * VALOR_RECRIA_EUROS;
  const ordenadas = [...incidencias].sort((a, b) => (b.fecha_incidencia ?? "").localeCompare(a.fecha_incidencia ?? ""));
  return {
    madre,
    edad: edadAnios(madre.fecha_nacimiento, hoy),
    crias,
    partos: fechas.size,
    ultimoParto,
    vendidas,
    ingresos,
    recrias,
    bajas,
    enFinca,
    otras,
    valorRecria,
    totalGenerado: ingresos + valorRecria,
    supervivencia: crias.length ? Math.round(((crias.length - bajas) / crias.length) * 100) : null,
    incidencias: ordenadas,
    problemasSalud: incidencias.filter((i) => !TIPOS_NO_SANITARIOS.includes(normalizarTipo(i.tipo_incidencia))).length,
    ultimaIncidencia: ordenadas[0] ?? null,
  };
}

/** Agrupa crías e incidencias por madre y calcula el resumen de cada una. */
export function resumirMadres(madres: Madre[], crias: Cria[], incidencias: Incidencia[], hoy = hoyISO()) {
  const criasPorMadre = agrupar(crias, (c) => c.id_madre_vinculada);
  const incPorMadre = agrupar(incidencias, (i) => i.id_madre_vinculada);
  return madres.map((m) => resumirMadre(m, criasPorMadre.get(m.id) ?? [], incPorMadre.get(m.id) ?? [], hoy));
}

export type Alerta = { texto: string; tono: Tono };

export function alertasMadre(r: ResumenMadre, hoy = hoyISO()): Alerta[] {
  const alertas: Alerta[] = [];
  if (r.edad !== null && r.edad >= EDAD_DESVIEJE) alertas.push({ texto: `Desvieje · ${r.edad} años`, tono: "rojo" });
  else if (r.edad !== null && r.edad >= EDAD_AVISO) alertas.push({ texto: `${r.edad} años`, tono: "ambar" });
  if (r.problemasSalud > 2) alertas.push({ texto: `Salud · ${r.problemasSalud} problemas`, tono: "violeta" });
  if (r.bajas > 1 || (r.supervivencia !== null && r.crias.length > 0 && r.supervivencia < 50))
    alertas.push({ texto: `Mortalidad · ${r.bajas} bajas`, tono: "rojo" });
  if (r.edad !== null && r.edad >= 2) {
    const referencia = r.ultimoParto ?? r.madre.fecha_alta ?? null;
    const meses = referencia ? diasEntre(referencia, hoy) / 30.44 : null;
    if (!r.ultimoParto && r.edad >= 2) alertas.push({ texto: "Nunca ha parido", tono: "ambar" });
    else if (meses !== null && meses > MESES_SIN_PARIR_AVISO)
      alertas.push({ texto: `Sin parir · ${Math.floor(meses)} meses`, tono: "ambar" });
  }
  return alertas;
}

/** Relaciona cada cría que pasó a recría con su ficha de madre adulta. */
export function mapaAdultas(madres: Madre[], crias: Cria[]) {
  const porId = new Map(madres.map((m) => [m.id, m]));
  const resultado = new Map<number, Madre>();
  const usadas = new Set<number>();
  for (const m of madres) {
    if (m.cria_origen_id != null) {
      resultado.set(m.cria_origen_id, m);
      usadas.add(m.id);
    }
  }
  // Para recrías antiguas sin vínculo directo: misma madre biológica y misma fecha de nacimiento.
  const grupos = new Map<string, Madre[]>();
  for (const m of [...madres].sort((a, b) => a.id - b.id)) {
    if (usadas.has(m.id) || !m.madre_id || !m.fecha_nacimiento) continue;
    const clave = `${m.madre_id}|${m.fecha_nacimiento.slice(0, 10)}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), m]);
  }
  for (const c of [...crias].sort((a, b) => a.id - b.id)) {
    if (c.destino !== "Recria" || resultado.has(c.id)) continue;
    const bio = porId.get(c.id_madre_vinculada);
    if (!bio) continue;
    const grupo = grupos.get(`${bio.numero_crotal_adulto}|${c.fecha_nacimiento?.slice(0, 10)}`);
    const adulta = grupo?.shift();
    if (adulta) resultado.set(c.id, adulta);
  }
  return resultado;
}

/** Nacidos, partos y prolificidad de un año. */
export function estadisticasAnio(crias: Cria[], anio: string) {
  const delAnio = crias.filter((c) => c.fecha_nacimiento?.startsWith(anio));
  const partos = new Set(delAnio.map((c) => `${c.id_madre_vinculada}|${c.fecha_nacimiento.slice(0, 10)}`)).size;
  return {
    nacidos: delAnio.length,
    partos,
    prolificidad: partos ? delAnio.length / partos : 0,
    machos: delAnio.filter((c) => c.sexo?.toUpperCase() === "MACHO").length,
    hembras: delAnio.filter((c) => c.sexo?.toUpperCase() === "HEMBRA").length,
    bajas: delAnio.filter((c) => c.destino === "Baja").length,
  };
}

export function agrupar<T, K>(lista: T[], clave: (x: T) => K) {
  const mapa = new Map<K, T[]>();
  for (const x of lista) {
    const k = clave(x);
    const g = mapa.get(k);
    if (g) g.push(x);
    else mapa.set(k, [x]);
  }
  return mapa;
}
