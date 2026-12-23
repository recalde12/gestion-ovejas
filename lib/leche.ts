import type { SupabaseClient } from "@supabase/supabase-js";
import { traerTodo } from "./datos";
import { diasEntre, hoyISO } from "./fechas";
import type { Cria } from "./tipos";

/** Una recogida del camión de la cooperativa. */
export type Recogida = {
  id: number;
  fecha: string;
  litros: number;
  hora: string | null;
  muestra: boolean | null;
  inhibidores: boolean | null;
  observaciones: string | null;
};

export async function traerRecogidas(sb: SupabaseClient): Promise<Recogida[]> {
  const filas = await traerTodo<Recogida>(
    (d, h) => sb.from("leche_recogidas").select("*").order("fecha").range(d, h) as unknown as PromiseLike<{ data: Recogida[] | null; error: null }>,
  );
  return filas.map((r) => ({ ...r, litros: Number(r.litros) }));
}

/** Campaña de una recogida: el ordeño de noviembre y diciembre ya es de la del año siguiente. */
export function campanaDe(fecha: string) {
  const anio = Number(fecha.slice(0, 4));
  return String(Number(fecha.slice(5, 7)) >= 11 ? anio + 1 : anio);
}

/** Campaña a la que aporta leche un parto: los de otoño (desde septiembre) son de la siguiente. */
export function campanaDeParto(fecha: string) {
  const anio = Number(fecha.slice(0, 4));
  return String(Number(fecha.slice(5, 7)) >= 9 ? anio + 1 : anio);
}

export type PuntoRitmo = { fecha: string; litros: number; dias: number; alDia: number };

export type ResumenLeche = {
  campana: string;
  recogidas: Recogida[];
  total: number;
  desde: string;
  hasta: string;
  dias: number;
  /** Litros al día de cada recogida (repartidos entre los días desde la anterior). */
  ritmo: PuntoRitmo[];
  pico: PuntoRitmo | null;
  porMes: { mes: string; litros: number; recogidas: Recogida[] }[];
  mejorMes: { mes: string; litros: number } | null;
  ovejasParidas: number;
  litrosPorOveja: number | null;
};

export function campanasConLeche(recogidas: Recogida[]) {
  return [...new Set(recogidas.map((r) => campanaDe(r.fecha)))].sort().reverse();
}

export function resumirCampana(todas: Recogida[], crias: Pick<Cria, "fecha_nacimiento" | "id_madre_vinculada">[], campana: string, hoy = hoyISO()): ResumenLeche | null {
  const recogidas = todas.filter((r) => campanaDe(r.fecha) === campana).sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (recogidas.length === 0) return null;
  const total = recogidas.reduce((s, r) => s + r.litros, 0);

  // La primera recogida no entra en el ritmo: no se sabe de cuántos días es la leche
  const ritmo = recogidas.slice(1).map((r, i) => {
    const dias = diasEntre(recogidas[i].fecha, r.fecha);
    return { fecha: r.fecha, litros: r.litros, dias, alDia: r.litros / dias };
  });

  const meses = new Map<string, Recogida[]>();
  for (const r of recogidas) meses.set(r.fecha.slice(0, 7), [...(meses.get(r.fecha.slice(0, 7)) ?? []), r]);
  const porMes = [...meses].map(([mes, lista]) => ({ mes, litros: lista.reduce((s, r) => s + r.litros, 0), recogidas: lista }));

  const ovejas = new Set(crias.filter((c) => c.fecha_nacimiento && c.fecha_nacimiento.slice(0, 10) <= hoy && campanaDeParto(c.fecha_nacimiento) === campana).map((c) => c.id_madre_vinculada));
  const mayor = <T,>(lista: T[], valor: (x: T) => number) => lista.reduce<T | null>((m, x) => (m === null || valor(x) > valor(m) ? x : m), null);
  return {
    campana,
    recogidas,
    total,
    desde: recogidas[0].fecha,
    hasta: recogidas[recogidas.length - 1].fecha,
    dias: diasEntre(recogidas[0].fecha, recogidas[recogidas.length - 1].fecha) + 1,
    ritmo,
    pico: mayor(ritmo, (p) => p.alDia),
    porMes,
    mejorMes: mayor(porMes, (m) => m.litros),
    ovejasParidas: ovejas.size,
    litrosPorOveja: ovejas.size ? total / ovejas.size : null,
  };
}

/**
 * Aviso si los litros de una recogida se salen mucho de lo que venía dando el rebaño
 * (suele ser un número mal tecleado). Devuelve null si parece normal.
 */
export function avisoLitros(otras: Recogida[], fecha: string, litros: number): string | null {
  const previas = otras.filter((r) => r.fecha < fecha && diasEntre(r.fecha, fecha) <= 10).sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (previas.length < 2) return null;
  const [anterior, ultima] = previas.slice(-2);
  const ritmoPrevio = ultima.litros / diasEntre(anterior.fecha, ultima.fecha);
  const dias = diasEntre(ultima.fecha, fecha);
  const ritmo = litros / dias;
  if (ritmo > ritmoPrevio * 1.7 || ritmo < ritmoPrevio * 0.55)
    return `Salen ${Math.round(ritmo)} litros al día (${dias} ${dias === 1 ? "día" : "días"} desde la anterior) y venías de ${Math.round(ritmoPrevio)}. ¿Está bien el número?`;
  return null;
}
