import { etiquetaDestino, type Tono } from "./config";
import { crotalRaro, normalizarCrotal } from "./crotal";
import { agrupar, mapaAdultas } from "./estadisticas";
import { FECHA_MINIMA, anioDe, diasEntre, esFechaValida, fmtFecha, hoyISO } from "./fechas";
import type { Cria, Incidencia, Madre } from "./tipos";

export type Problema = {
  clave: string;
  grupo: string;
  texto: string;
  tono: Tono;
  enlaces: { texto: string; href: string }[];
};

function fechaMala(iso: string | null | undefined, hoy: string) {
  if (!iso) return false;
  const f = iso.slice(0, 10);
  return !/^\d{4}-\d{2}-\d{2}$/.test(f) || !esFechaValida(f) || f > hoy || f < FECHA_MINIMA;
}

/** Busca datos que casi seguro son errores de tecleo para poder corregirlos. */
export function detectarProblemas(madres: Madre[], crias: Cria[], incidencias: Incidencia[], hoy = hoyISO()): Problema[] {
  const p: Problema[] = [];
  const madrePorId = new Map(madres.map((m) => [m.id, m]));
  const fichaMadre = (m: Madre) => ({ texto: m.numero_crotal_adulto || `Madre #${m.id}`, href: `/madres/${m.id}` });
  const fichaCria = (c: Cria) => ({ texto: c.crotal_nacimiento || `Cría #${c.id}`, href: `/crias/${c.id}` });

  // Crotales
  for (const m of madres) {
    if (crotalRaro(m.numero_crotal_adulto))
      p.push({ clave: `cr-m-${m.id}`, grupo: "Crotales con caracteres raros", tono: "ambar", texto: `Madre "${m.numero_crotal_adulto}" debería ser ${normalizarCrotal(m.numero_crotal_adulto)}`, enlaces: [fichaMadre(m)] });
    else if (normalizarCrotal(m.numero_crotal_adulto).length < 4)
      p.push({ clave: `co-m-${m.id}`, grupo: "Crotales demasiado cortos", tono: "ambar", texto: `Madre con crotal "${m.numero_crotal_adulto}" (${m.estado})`, enlaces: [fichaMadre(m)] });
  }
  // Los crotales oficiales son ES + 12 cifras (los antiguos, sin ES, no se comprueban)
  for (const m of madres) {
    const cifras = /^ES(\d+)$/.exec(normalizarCrotal(m.numero_crotal_adulto))?.[1].length;
    if (cifras !== undefined && cifras !== 12)
      p.push({ clave: `ci-m-${m.id}`, grupo: "Crotales con cifras de más o de menos", tono: "ambar", texto: `Madre ${m.numero_crotal_adulto}: tiene ${cifras} cifras y deberían ser 12`, enlaces: [fichaMadre(m)] });
  }
  for (const c of crias) {
    if (crotalRaro(c.crotal_nacimiento))
      p.push({ clave: `cr-c-${c.id}`, grupo: "Crotales con caracteres raros", tono: "ambar", texto: `Cría "${c.crotal_nacimiento}" debería ser ${normalizarCrotal(c.crotal_nacimiento)}`, enlaces: [fichaCria(c)] });
  }

  // Duplicados (iguales una vez corregidos, p. ej. "ÉS24..." y "ES24...")
  const porCrotal = new Map<string, Madre[]>();
  for (const m of madres) {
    const k = normalizarCrotal(m.numero_crotal_adulto);
    if (k) porCrotal.set(k, [...(porCrotal.get(k) ?? []), m]);
  }
  for (const [k, lista] of porCrotal) {
    if (lista.length > 1)
      p.push({ clave: `dup-${k}`, grupo: "Madres posiblemente duplicadas", tono: "rojo", texto: `${lista.length} fichas para el crotal ${k}`, enlaces: lista.map(fichaMadre) });
  }

  // El crotal corto de las crías se reutiliza cada año, pero no dentro del mismo año
  const criasPorCrotal = new Map<string, Cria[]>();
  for (const c of crias) {
    const k = normalizarCrotal(c.crotal_nacimiento);
    if (k && c.fecha_nacimiento) criasPorCrotal.set(`${k}|${c.fecha_nacimiento.slice(0, 4)}`, [...(criasPorCrotal.get(`${k}|${c.fecha_nacimiento.slice(0, 4)}`) ?? []), c]);
  }
  for (const [k, lista] of criasPorCrotal) {
    if (lista.length < 2) continue;
    const [crotal, anio] = k.split("|");
    p.push({
      clave: `dup-c-${k}`,
      grupo: "Crías con el mismo crotal",
      tono: "ambar",
      texto: `Crotal ${crotal} repetido en ${anio}`,
      enlaces: lista.map((c) => ({ texto: `${fmtFecha(c.fecha_nacimiento).slice(0, 5)} · ${etiquetaDestino(c.destino)}`, href: `/crias/${c.id}` })),
    });
  }

  // Fechas
  for (const m of madres)
    if (fechaMala(m.fecha_nacimiento, hoy))
      p.push({ clave: `f-m-${m.id}`, grupo: "Fechas imposibles", tono: "rojo", texto: `Madre ${m.numero_crotal_adulto}: nacida el ${fmtFecha(m.fecha_nacimiento)}`, enlaces: [fichaMadre(m)] });
  for (const c of crias) {
    if (fechaMala(c.fecha_nacimiento, hoy))
      p.push({ clave: `f-c-${c.id}`, grupo: "Fechas imposibles", tono: "rojo", texto: `Cría ${c.crotal_nacimiento}: nacida el ${fmtFecha(c.fecha_nacimiento)}`, enlaces: [fichaCria(c)] });
    if (fechaMala(c.fecha_venta, hoy))
      p.push({ clave: `f-v-${c.id}`, grupo: "Fechas imposibles", tono: "rojo", texto: `Cría ${c.crotal_nacimiento}: vendida el ${fmtFecha(c.fecha_venta)}`, enlaces: [fichaCria(c)] });
    const madre = madrePorId.get(c.id_madre_vinculada);
    if (madre?.fecha_nacimiento && c.fecha_nacimiento && !fechaMala(madre.fecha_nacimiento, hoy) && !fechaMala(c.fecha_nacimiento, hoy)) {
      if (diasEntre(madre.fecha_nacimiento, c.fecha_nacimiento) < 300)
        p.push({ clave: `j-${c.id}`, grupo: "Madre demasiado joven en el parto", tono: "ambar", texto: `Cría ${c.crotal_nacimiento} (${fmtFecha(c.fecha_nacimiento)}) y su madre nació el ${fmtFecha(madre.fecha_nacimiento)}`, enlaces: [fichaCria(c), fichaMadre(madre)] });
    }
  }
  for (const i of incidencias) {
    const madre = i.id_madre_vinculada ? madrePorId.get(i.id_madre_vinculada) : undefined;
    const enlaces = [{ texto: "Ver incidencias", href: `/incidencias?editar=${i.id}` }];
    if (!i.fecha_incidencia)
      p.push({ clave: `if-${i.id}`, grupo: "Incidencias incompletas", tono: "ambar", texto: `${i.tipo_incidencia} de ${madre?.numero_crotal_adulto ?? "?"} sin fecha`, enlaces });
    else if (fechaMala(i.fecha_incidencia, hoy))
      p.push({ clave: `if-${i.id}`, grupo: "Fechas imposibles", tono: "rojo", texto: `Incidencia ${i.tipo_incidencia} el ${fmtFecha(i.fecha_incidencia)}`, enlaces });
    if (!madre)
      p.push({ clave: `im-${i.id}`, grupo: "Incidencias incompletas", tono: "ambar", texto: `${i.tipo_incidencia} sin oveja asociada`, enlaces });
  }

  // Ventas
  for (const c of crias) {
    if (c.destino === "Venta" && (c.precio_venta === null || c.precio_venta === undefined))
      p.push({ clave: `vp-${c.id}`, grupo: "Ventas incompletas", tono: "ambar", texto: `Cría ${c.crotal_nacimiento} vendida sin precio`, enlaces: [fichaCria(c)] });
    if (c.precio_venta !== null && c.precio_venta !== undefined && c.destino !== "Venta")
      p.push({ clave: `vd-${c.id}`, grupo: "Ventas incompletas", tono: "ambar", texto: `Cría ${c.crotal_nacimiento} con precio (${c.precio_venta} €) pero destino "${c.destino ?? "En finca"}"`, enlaces: [fichaCria(c)] });
  }

  // Recrías sin ficha de adulta
  const adultas = mapaAdultas(madres, crias);
  const sinFicha = agrupar(crias.filter((c) => c.destino === "Recria" && !adultas.has(c.id)), (c) => anioDe(c.fecha_nacimiento));
  for (const [anio, lista] of sinFicha) {
    // Muchas de golpe: vienen de "Dar salida" en grupo y no tiene sentido listarlas una a una
    if (lista.length > 10) {
      p.push({ clave: `ra-${anio}`, grupo: "Recrías sin ficha de madre", tono: "gris", texto: `${lista.length} crías de ${anio} se quedaron de madres, sin saber qué ficha es la de cada una`, enlaces: [{ texto: "Ver recrías", href: "/crias?destino=Recria" }] });
      continue;
    }
    for (const c of lista)
      p.push({ clave: `ra-${c.id}`, grupo: "Recrías sin ficha de madre", tono: "gris", texto: `Cría ${c.crotal_nacimiento} pasó a recría pero no se encuentra su ficha de adulta`, enlaces: [fichaCria(c)] });
  }

  return p;
}
