import type { SupabaseClient } from "@supabase/supabase-js";
import { traerTodo } from "./datos";
import { agrupar } from "./estadisticas";
import { diasEntre, hoyISO, sumarDias } from "./fechas";
import type { Madre } from "./tipos";

export type Tratamiento = {
  id: number;
  id_madre: number | null;
  id_cria: number | null;
  medicamento: string;
  motivo: string | null;
  dosis: string | null;
  fecha_inicio: string;
  /** Día de la última dosis. */
  fecha_fin: string;
  supresion_carne: number;
  supresion_leche: number;
  observaciones: string | null;
};

export function traerTratamientos(sb: SupabaseClient): Promise<Tratamiento[]> {
  return traerTodo<Tratamiento>(
    (d, h) => sb.from("tratamientos").select("*").order("id").range(d, h) as unknown as PromiseLike<{ data: Tratamiento[] | null; error: null }>,
  );
}

/**
 * Primer día en que ya se puede aprovechar. Los plazos cuentan días completos desde la
 * última dosis y no se apunta la hora, así que se suma uno más para ir sobre seguro.
 */
export function libreDesde(fechaFin: string, dias: number) {
  return dias > 0 ? sumarDias(fechaFin, dias + 1) : fechaFin;
}

/** Fecha desde la que queda libre cada cosa (null = no está en supresión). */
export type Supresion = { carne: string | null; leche: string | null; medicamentos: string[] };

/** Supresión de un animal en una fecha, juntando todos sus tratamientos. */
export function supresionEn(tratamientos: Tratamiento[], fecha = hoyISO()): Supresion | null {
  let carne: string | null = null;
  let leche: string | null = null;
  const medicamentos = new Set<string>();
  for (const t of tratamientos) {
    if (fecha < t.fecha_inicio) continue;
    const libreCarne = libreDesde(t.fecha_fin, t.supresion_carne);
    const libreLeche = libreDesde(t.fecha_fin, t.supresion_leche);
    if (t.supresion_carne > 0 && fecha < libreCarne) {
      if (!carne || libreCarne > carne) carne = libreCarne;
      medicamentos.add(t.medicamento);
    }
    if (t.supresion_leche > 0 && fecha < libreLeche) {
      if (!leche || libreLeche > leche) leche = libreLeche;
      medicamentos.add(t.medicamento);
    }
  }
  return carne || leche ? { carne, leche, medicamentos: [...medicamentos] } : null;
}

/** Tratamientos de una madre, incluidos los que recibió de cordera. */
export function tratamientosDeMadre(madre: Pick<Madre, "id" | "cria_origen_id">, todos: Tratamiento[]) {
  return todos.filter((t) => t.id_madre === madre.id || (madre.cria_origen_id != null && t.id_cria === madre.cria_origen_id));
}

/** Animales en supresión en una fecha, por id. */
export function animalesEnSupresion(todos: Tratamiento[], madres: Pick<Madre, "id" | "cria_origen_id">[], fecha = hoyISO()) {
  const porMadre = agrupar(todos.filter((t) => t.id_madre !== null), (t) => t.id_madre as number);
  const porCria = agrupar(todos.filter((t) => t.id_cria !== null), (t) => t.id_cria as number);
  const resMadres = new Map<number, Supresion>();
  const resCrias = new Map<number, Supresion>();
  for (const m of madres) {
    const s = supresionEn([...(porMadre.get(m.id) ?? []), ...(m.cria_origen_id != null ? (porCria.get(m.cria_origen_id) ?? []) : [])], fecha);
    if (s) resMadres.set(m.id, s);
  }
  for (const [id, lista] of porCria) {
    const s = supresionEn(lista, fecha);
    if (s) resCrias.set(id, s);
  }
  return { madres: resMadres, crias: resCrias };
}

/** Mismo medicamento, fechas y plazos: se apuntaron juntos y se corrigen juntos. */
export function gruposTratamiento(todos: Tratamiento[]) {
  const clave = (t: Tratamiento) =>
    [t.medicamento, t.motivo, t.dosis, t.fecha_inicio, t.fecha_fin, t.supresion_carne, t.supresion_leche, t.observaciones, t.id_madre !== null].join("|");
  return [...agrupar(todos, clave)]
    .map(([k, lista]) => ({
      clave: k,
      lista,
      t: lista[0],
      carne: libreDesde(lista[0].fecha_fin, lista[0].supresion_carne),
      leche: libreDesde(lista[0].fecha_fin, lista[0].supresion_leche),
    }))
    .sort((a, b) => b.t.fecha_inicio.localeCompare(a.t.fecha_inicio) || b.t.id - a.t.id);
}

export type MedicamentoConocido = { medicamento: string; dosis: string | null; dias: number; carne: number; leche: number | null };

/**
 * Últimos datos usados con cada medicamento, para no volver a teclearlos.
 * El plazo de leche solo se recuerda de tratamientos a ovejas: en las crías no se pregunta
 * y se guarda un 0 que no es un plazo real.
 */
export function medicamentosConocidos(todos: Tratamiento[]) {
  const mapa = new Map<string, MedicamentoConocido>();
  for (const t of [...todos].sort((a, b) => a.id - b.id)) {
    const clave = t.medicamento.trim().toLowerCase();
    mapa.set(clave, {
      medicamento: t.medicamento,
      dosis: t.dosis,
      dias: diasEntre(t.fecha_inicio, t.fecha_fin) + 1,
      carne: t.supresion_carne,
      leche: t.id_madre !== null ? t.supresion_leche : (mapa.get(clave)?.leche ?? null),
    });
  }
  return mapa;
}
