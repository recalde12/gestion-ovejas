import { TriangleAlert, Mars, Venus } from "lucide-react";
import { crotalRaro, partesCrotal } from "@/lib/crotal";
import { cn } from "@/lib/formato";

const TAMANOS = {
  sm: "text-base",
  md: "text-lg",
  lg: "text-2xl sm:text-3xl",
} as const;

/**
 * Muestra un crotal con los últimos dígitos destacados (los que se leen en el
 * campo) y el resto en gris. Nunca se corta: si no cabe, salta de línea.
 */
export function Crotal({ valor, tam = "md", className }: { valor: string | null | undefined; tam?: keyof typeof TAMANOS; className?: string }) {
  if (!valor) return <span className={cn(TAMANOS[tam], "font-semibold text-gray-400", className)}>—</span>;
  const { prefijo, numero } = partesCrotal(valor);
  const raro = crotalRaro(valor);
  return (
    <span className={cn("inline-flex min-w-0 items-baseline gap-1 tabular-nums leading-tight", TAMANOS[tam], className)}>
      <span className="min-w-0">
        {prefijo && <span className="break-all font-medium text-gray-400">{prefijo}</span>}
        <span className="whitespace-nowrap font-bold tracking-tight text-gray-900">{numero}</span>
      </span>
      {raro && (
        <span title="Crotal con caracteres raros: revísalo" className="self-center text-amber-500">
          <TriangleAlert className="size-4" aria-label="Crotal con caracteres raros" />
        </span>
      )}
    </span>
  );
}

export function IconoSexo({ sexo, className }: { sexo: string | null | undefined; className?: string }) {
  const s = (sexo ?? "").toUpperCase();
  if (s === "MACHO") return <Mars className={cn("size-4 text-blue-600", className)} aria-label="Macho" />;
  if (s === "HEMBRA") return <Venus className={cn("size-4 text-pink-600", className)} aria-label="Hembra" />;
  return <span className={cn("text-xs text-gray-400", className)}>?</span>;
}
