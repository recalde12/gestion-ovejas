import type { SVGProps } from "react";

/** Trazos de la oveja (24×24), compartidos con app/icon.svg. */
export const TRAZOS_OVEJA = [
  // cuerpo de lana
  "M8.5 15.5a2.5 2.5 0 0 1-.5-4.9 2.5 2.5 0 0 1 3.6-2.8 2.7 2.7 0 0 1 4.6 0 2.5 2.5 0 0 1 3.6 2.8 2.5 2.5 0 0 1-.5 4.9z",
  // patas
  "M11 15.5V20M17 15.5V20",
  // oreja
  "M3.4 9.4 2 8.4",
];

/** Icono de oveja con el mismo estilo de trazo que lucide-react. */
export function IconoOveja(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      {TRAZOS_OVEJA.map((d) => (
        <path key={d} d={d} />
      ))}
      {/* cabeza */}
      <ellipse cx="5" cy="11.3" rx="2.2" ry="2.7" />
    </svg>
  );
}
