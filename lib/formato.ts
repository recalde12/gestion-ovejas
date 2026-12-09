export function eur(valor: number | null | undefined, decimales: 0 | 2 = 2) {
  return (valor ?? 0).toLocaleString("es-ES", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: decimales,
    useGrouping: true, // "8.913 €" en vez de "8913 €"
  });
}

export function num(valor: number | null | undefined) {
  return (valor ?? 0).toLocaleString("es-ES", { useGrouping: true });
}

/** Une clases de Tailwind ignorando las vacías. */
export function cn(...clases: (string | false | null | undefined)[]) {
  return clases.filter(Boolean).join(" ");
}

/** "estanislao " → "Estanislao" (para mostrar y agrupar clientes). */
export function nombrePropio(texto: string | null | undefined) {
  const t = (texto ?? "").trim().toLowerCase();
  return t.replace(/(^|\s)\S/g, (l) => l.toUpperCase());
}

export function plural(n: number, singular: string, pluralTexto = `${singular}s`) {
  return `${num(n)} ${n === 1 ? singular : pluralTexto}`;
}
