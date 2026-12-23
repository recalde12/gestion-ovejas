import type { SupabaseClient } from "@supabase/supabase-js";
import type { Cria, Incidencia, Madre } from "./tipos";

type Respuesta<T> = { data: T[] | null; error: { message: string; code?: string } | null };

const PAGINA = 1000;

/**
 * Trae TODAS las filas de una consulta, de 1000 en 1000.
 * Supabase corta cualquier consulta en 1000 filas sin avisar, así que las
 * tablas que crecen (crías, incidencias...) hay que pedirlas por páginas.
 * La consulta debe ir ordenada por una columna única (p. ej. id).
 */
export async function traerTodo<T>(consulta: (desde: number, hasta: number) => PromiseLike<Respuesta<T>>): Promise<T[]> {
  const filas: T[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await consulta(desde, desde + PAGINA - 1);
    if (error) throw error;
    filas.push(...(data ?? []));
    if (!data || data.length < PAGINA) break;
  }
  return filas;
}

export function traerMadres(sb: SupabaseClient, columnas = "*") {
  return traerTodo<Madre>((d, h) => sb.from("madres").select(columnas).order("id").range(d, h) as unknown as PromiseLike<Respuesta<Madre>>);
}

export function traerCrias(sb: SupabaseClient, columnas = "*") {
  return traerTodo<Cria>((d, h) => sb.from("crias").select(columnas).order("id").range(d, h) as unknown as PromiseLike<Respuesta<Cria>>);
}

export function traerIncidencias(sb: SupabaseClient, columnas = "*") {
  return traerTodo<Incidencia>((d, h) => sb.from("incidencias").select(columnas).order("id").range(d, h) as unknown as PromiseLike<Respuesta<Incidencia>>);
}

export type CriaEnFinca = Cria & { crotalMadre: string };

/** Crías sin destino, de la más vieja a la más joven, con el crotal de su madre. */
export async function traerCriasEnFinca(sb: SupabaseClient): Promise<CriaEnFinca[]> {
  const [crias, madres] = await Promise.all([
    traerTodo<Cria>((d, h) => sb.from("crias").select("*").is("destino", null).order("id").range(d, h) as unknown as PromiseLike<Respuesta<Cria>>),
    traerMadres(sb, "id, numero_crotal_adulto"),
  ]);
  const porId = new Map(madres.map((m) => [m.id, m.numero_crotal_adulto]));
  return crias
    .map((c) => ({ ...c, crotalMadre: porId.get(c.id_madre_vinculada) ?? "" }))
    .sort((a, b) => (a.fecha_nacimiento ?? "").localeCompare(b.fecha_nacimiento ?? "") || a.id - b.id);
}

/** Parte una lista en trozos, para no mandar direcciones demasiado largas a Supabase. */
export function enLotes<T>(lista: T[], tamano = 300): T[][] {
  return Array.from({ length: Math.ceil(lista.length / tamano) }, (_, i) => lista.slice(i * tamano, (i + 1) * tamano));
}

/** Apunta un movimiento en el diario (tabla partos_incidencias). Si falla no bloquea nada. */
export async function apuntarDiario(
  sb: SupabaseClient,
  filas: { tipo: string; crotal_animal: string; descripcion: string; cantidad_crias?: number }[],
) {
  if (filas.length === 0) return;
  const { error } = await sb.from("partos_incidencias").insert(filas);
  if (error) console.warn("No se pudo apuntar en el diario:", error.message);
}

/** Convierte cualquier error de Supabase / red en un mensaje entendible. */
export function mensajeError(e: unknown): string {
  const err = e as { message?: string; code?: string } | null;
  const msg = err?.message ?? String(e);
  if (err?.code === "23505") return "Ya existe un registro con ese crotal.";
  if (err?.code === "23503") return "No se puede borrar: tiene otros datos apuntados, como tratamientos.";
  if (err?.code === "42501" || /row-level security|permission denied/i.test(msg))
    return "No tienes permiso para hacer esto. ¿Has iniciado sesión?";
  if (err?.code === "PGRST204" || /column .* does not exist|Could not find the '.*' column/i.test(msg))
    return "Falta aplicar la actualización de la base de datos (supabase/01_esquema_mejoras.sql).";
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return "Sin conexión. Revisa la cobertura e inténtalo de nuevo.";
  return msg;
}
