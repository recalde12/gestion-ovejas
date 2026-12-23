import { DIAS_ENTRE_PARTOS, PLAZOS_PARTO, type TipoReproductivo } from "./config";
import { agrupar } from "./estadisticas";
import { diasEntre, esFechaValida, hoyISO, sumarDias } from "./fechas";
import type { Cria, Incidencia, Madre } from "./tipos";

export type EstadoPrevision = "prevista" | "en_fechas" | "pasada";

export type Prevision = {
  madre: Madre;
  origen: TipoReproductivo;
  fechaEvento: string;
  /** Día más probable y margen (incluye las que quedan en el segundo celo). */
  probable: string;
  desde: string;
  hasta: string;
  /** Hay una ecografía positiva posterior. */
  confirmada: boolean;
  estado: EstadoPrevision;
};

/** Parto orientativo: un año después del último, porque no hay esponjas ni cubrición apuntadas. */
export type PrevisionHistorial = { madre: Madre; ultimoParto: string; probable: string };

export type ResultadoLote = {
  clave: string;
  tipo: TipoReproductivo;
  fecha: string;
  probable: string;
  desde: string;
  hasta: string;
  total: number;
  /** Parieron dentro del margen. */
  paridas: number;
  /** Parieron antes de lo posible: ya estaban preñadas al tratarlas. */
  yaPrenadas: number;
  /** Aún están a tiempo. */
  pendientes: number;
  /** Se pasó el margen sin parto registrado. */
  sinParto: number;
};

/** "Preñada" → "PRENADA": compara tipos sin depender de tildes ni mayúsculas. */
function claveTipo(tipo: string | null | undefined) {
  return (tipo ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
}

export function tipoReproductivo(tipo: string | null | undefined): TipoReproductivo | null {
  const t = claveTipo(tipo);
  if (t === "ESPONJAS" || t === "ESPONJA") return "ESPONJAS";
  if (t === "CUBRICION") return "CUBRICIÓN";
  return null;
}

export function calcularParto(tipo: TipoReproductivo, fecha: string) {
  const p = PLAZOS_PARTO[tipo];
  return { probable: sumarDias(fecha, p.dias), desde: sumarDias(fecha, p.desde), hasta: sumarDias(fecha, p.hasta) };
}

const dia = (iso: string) => iso.slice(0, 10);

/** Fechas creíbles: bien escritas y no futuras (hay algún año mal tecleado en los datos). */
function creible(iso: string | null | undefined, hoy: string): iso is string {
  return !!iso && esFechaValida(iso) && dia(iso) <= hoy;
}

function historial(madre: Madre, crias: Cria[], incidencias: Incidencia[], hoy: string) {
  const inc = incidencias.filter((i) => creible(i.fecha_incidencia, hoy)).map((i) => ({ tipo: i.tipo_incidencia, fecha: dia(i.fecha_incidencia!) }));
  const partos = [...new Set(crias.filter((c) => creible(c.fecha_nacimiento, hoy)).map((c) => dia(c.fecha_nacimiento)))].sort();
  // Un aborto o un parto muerto también cierran la gestación, aunque no haya cría.
  const perdidas = inc.filter((i) => claveTipo(i.tipo) === "ABORTO" || claveTipo(i.tipo).startsWith("PARTO MUERTO")).map((i) => i.fecha);
  const eventos = inc
    .flatMap((i) => {
      const tipo = tipoReproductivo(i.tipo);
      return tipo ? [{ tipo, fecha: i.fecha }] : [];
    })
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const ecos = inc
    .filter((i) => ["PRENADA", "VACIA"].includes(claveTipo(i.tipo)))
    .map((i) => ({ prenada: claveTipo(i.tipo) === "PRENADA", fecha: i.fecha }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  return { madre, partos, finales: [...partos, ...perdidas].sort(), eventos, ecos };
}

/** Parto previsto de una madre según sus últimas esponjas o cubrición (null si no espera ninguno). */
export function preverParto(madre: Madre, crias: Cria[], incidencias: Incidencia[], hoy = hoyISO()): Prevision | null {
  const h = historial(madre, crias, incidencias, hoy);
  const evento = h.eventos.at(-1); // si hay esponjas y luego cubrición, la cubrición es más exacta
  if (!evento || h.finales.some((f) => f > evento.fecha)) return null;
  const eco = h.ecos.filter((e) => e.fecha >= evento.fecha).at(-1);
  if (eco && !eco.prenada) return null;
  const plazo = calcularParto(evento.tipo, evento.fecha);
  return {
    madre,
    origen: evento.tipo,
    fechaEvento: evento.fecha,
    ...plazo,
    confirmada: !!eco?.prenada,
    estado: hoy < plazo.desde ? "prevista" : hoy <= plazo.hasta ? "en_fechas" : "pasada",
  };
}

export function calendarioPartos(madres: Madre[], crias: Cria[], incidencias: Incidencia[], hoy = hoyISO()) {
  const criasDe = agrupar(crias, (c) => c.id_madre_vinculada);
  const incDe = agrupar(incidencias, (i) => i.id_madre_vinculada);
  const previsiones: Prevision[] = [];
  const pasadas: Prevision[] = [];
  const porHistorial: PrevisionHistorial[] = [];
  /** Ecografía positiva sin esponjas ni cubrición apuntadas: no se puede calcular la fecha. */
  const prenadasSinFecha: { madre: Madre; eco: string }[] = [];

  for (const m of madres) {
    if (m.estado !== "Activa") continue;
    const c = criasDe.get(m.id) ?? [];
    const i = incDe.get(m.id) ?? [];
    const p = preverParto(m, c, i, hoy);
    if (p && p.estado !== "pasada") {
      previsiones.push(p);
      continue;
    }
    if (p && diasEntre(p.hasta, hoy) <= 365) pasadas.push(p);

    const h = historial(m, c, i, hoy);
    const eco = h.ecos.at(-1);
    const ecoVigente = eco && !h.finales.some((f) => f > eco.fecha) && diasEntre(eco.fecha, hoy) <= 150;
    if (ecoVigente && eco.prenada && !p) {
      prenadasSinFecha.push({ madre: m, eco: eco.fecha });
      continue;
    }
    if (ecoVigente && !eco.prenada && diasEntre(eco.fecha, hoy) <= 90) continue; // vacía hace poco
    const ultimoParto = h.partos.at(-1);
    if (!ultimoParto) continue;
    const probable = sumarDias(ultimoParto, DIAS_ENTRE_PARTOS);
    const faltan = diasEntre(hoy, probable);
    if (faltan >= -30 && faltan <= 120) porHistorial.push({ madre: m, ultimoParto, probable });
  }

  const porFecha = (a: { probable: string; madre: Madre }, b: { probable: string; madre: Madre }) =>
    a.probable.localeCompare(b.probable) || a.madre.numero_crotal_adulto.localeCompare(b.madre.numero_crotal_adulto);
  return {
    previsiones: previsiones.sort(porFecha),
    pasadas: pasadas.sort(porFecha),
    porHistorial: porHistorial.sort(porFecha),
    prenadasSinFecha,
  };
}

/** Qué pasó con cada lote de esponjas o cubrición. */
export function resultadosLotes(madres: Madre[], crias: Cria[], incidencias: Incidencia[], hoy = hoyISO()): ResultadoLote[] {
  const existe = new Set(madres.map((m) => m.id));
  const criasDe = agrupar(crias, (c) => c.id_madre_vinculada);
  const lotes = new Map<string, { tipo: TipoReproductivo; fecha: string; madres: Set<number> }>();
  for (const i of incidencias) {
    const tipo = tipoReproductivo(i.tipo_incidencia);
    if (!tipo || !creible(i.fecha_incidencia, hoy) || !i.id_madre_vinculada || !existe.has(i.id_madre_vinculada)) continue;
    const fecha = dia(i.fecha_incidencia);
    const clave = `${tipo}|${fecha}`;
    const lote = lotes.get(clave) ?? { tipo, fecha, madres: new Set<number>() };
    lote.madres.add(i.id_madre_vinculada);
    lotes.set(clave, lote);
  }
  return [...lotes]
    .map(([clave, l]) => {
      const plazo = calcularParto(l.tipo, l.fecha);
      const r = { clave, tipo: l.tipo, fecha: l.fecha, ...plazo, total: l.madres.size, paridas: 0, yaPrenadas: 0, pendientes: 0, sinParto: 0 };
      for (const id of l.madres) {
        const parto = (criasDe.get(id) ?? [])
          .filter((c) => creible(c.fecha_nacimiento, hoy) && dia(c.fecha_nacimiento) > l.fecha)
          .map((c) => dia(c.fecha_nacimiento))
          .sort()[0];
        if (parto && parto < plazo.desde) r.yaPrenadas++;
        else if (parto && parto <= plazo.hasta) r.paridas++;
        else if (!parto && hoy <= plazo.hasta) r.pendientes++;
        else r.sinParto++;
      }
      return r;
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}
