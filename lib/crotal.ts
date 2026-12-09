/**
 * Deja un crotal en mayúsculas, sin espacios ni caracteres raros.
 * Corrige los errores típicos del teclado: "ÉS12..." → "ES12...", "24¹2..." → "2412...", "271º" → "271".
 */
export function normalizarCrotal(valor: string | null | undefined) {
  return (valor ?? "")
    .replace(/[ºª°]/g, "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/** true si el crotal tiene algo distinto de letras y números (p. ej. "ÉS24..."). */
export function crotalRaro(valor: string | null | undefined) {
  return !!valor && !/^[A-Z0-9]+$/.test(valor);
}

/** ¿El texto buscado coincide con el crotal? Admite buscar por los últimos dígitos. */
export function coincideCrotal(crotal: string | null | undefined, busqueda: string) {
  const q = normalizarCrotal(busqueda);
  if (!q) return true;
  return normalizarCrotal(crotal).includes(q);
}

/** Divide un crotal largo en prefijo (pequeño) y los últimos 5 dígitos (los que se leen en el campo). */
export function partesCrotal(valor: string | null | undefined) {
  const v = valor ?? "";
  if (v.length <= 8) return { prefijo: "", numero: v };
  return { prefijo: v.slice(0, -5), numero: v.slice(-5) };
}
