import type { Destino } from "./tipos";

/** Valor con el que se cuenta cada cría que pasa a recría en el ranking. */
export const VALOR_RECRIA_EUROS = 120;

/** Edad (años) a partir de la que se avisa / se recomienda desvieje. */
export const EDAD_AVISO = 6;
export const EDAD_DESVIEJE = 7;

/** Meses sin parir a partir de los que una madre adulta se considera improductiva. */
export const MESES_SIN_PARIR_AVISO = 18;

/** Días sin gestionar a partir de los que una cría en finca sale como pendiente. */
export const DIAS_CRIA_PENDIENTE = 90;

export const DESTINOS: { valor: Destino; etiqueta: string }[] = [
  { valor: "Venta", etiqueta: "Venta" },
  { valor: "Recria", etiqueta: "Recría" },
  { valor: "Regalo", etiqueta: "Regalo" },
  { valor: "Baja", etiqueta: "Baja" },
  { valor: "Salida", etiqueta: "Ya no está" },
];

export function etiquetaDestino(d: string | null | undefined) {
  if (!d) return "En finca";
  return DESTINOS.find((x) => x.valor === d)?.etiqueta ?? d;
}

/** Dónde se guardan las crías marcadas al pasar de "Dar salida" a "Vender". */
export const CLAVE_SELECCION_VENTA = "ventas.seleccion";

/** Tipos de incidencia que se ofrecen al registrar (se añaden los que ya existan en la BBDD). */
export const TIPOS_INCIDENCIA = [
  "ESPONJAS",
  "CUBRICIÓN",
  "PREÑADA",
  "VACÍA",
  "VACUNA",
  "TRATAMIENTO",
  "MAMIA",
  "COJERA",
  "SECA",
  "ABORTO",
  "PARTO MUERTO",
  "VIEJA",
  "VENTA",
  "BAJA",
  "MUERTA",
];

/** Estos tipos sacan a la madre del censo activo. */
export const TIPOS_BAJA = ["BAJA", "VENTA", "MUERTA", "VIEJA"];

/** Estos tipos no son problemas de salud (no cuentan como "mala salud" en el ranking). */
export const TIPOS_NO_SANITARIOS = ["ESPONJAS", "CUBRICIÓN", "PREÑADA", "VACÍA", "VACUNA", "VENTA", "BAJA", "MUERTA", "VIEJA"];

export type TipoReproductivo = "ESPONJAS" | "CUBRICIÓN";

/**
 * Días hasta el parto y margen, contando desde la fecha apuntada.
 * Esponjas: la fecha es la de PONERLAS (14 días puestas + celo + gestación). Medido en
 * el lote del 27/03/2026: los partos llegaron a los 168-173 días. El margen incluye el
 * segundo celo (unos 17 días después).
 */
export const PLAZOS_PARTO: Record<TipoReproductivo, { dias: number; desde: number; hasta: number }> = {
  ESPONJAS: { dias: 168, desde: 160, hasta: 190 },
  "CUBRICIÓN": { dias: 150, desde: 144, hasta: 172 },
};

/** Días entre un parto y el siguiente en este rebaño (mediana 360; más de la mitad entre 11 y 13 meses). */
export const DIAS_ENTRE_PARTOS = 360;

export function normalizarTipo(tipo: string | null | undefined) {
  return (tipo ?? "").trim().toUpperCase();
}

export type Tono = "verde" | "gris" | "rojo" | "violeta" | "ambar" | "azul" | "cielo";

export function tonoDestino(d: string | null | undefined): Tono {
  switch (d) {
    case "Venta":
      return "verde";
    case "Recria":
      return "violeta";
    case "Salida":
      return "gris";
    case "Regalo":
      return "ambar";
    case "Baja":
      return "rojo";
    default:
      return "cielo";
  }
}

export function tonoTipoIncidencia(tipo: string | null | undefined): Tono {
  const t = normalizarTipo(tipo);
  if (["BAJA", "MUERTA", "VIEJA"].includes(t) || t.startsWith("PARTO MUERTO") || t === "ABORTO") return "rojo";
  if (t === "VENTA") return "verde";
  if (t === "PREÑADA") return "verde";
  if (["ESPONJAS", "ESPONJA", "CUBRICIÓN", "VACUNA", "TRATAMIENTO"].includes(t)) return "azul";
  if (["MAMIA", "COJERA", "SECA"].includes(t)) return "ambar";
  return "gris";
}
