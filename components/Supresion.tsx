import { TriangleAlert } from "lucide-react";
import { Aviso } from "./ui";
import { fmtFecha } from "@/lib/fechas";
import type { Supresion } from "@/lib/tratamientos";

/** Aviso de un animal en supresión, para su ficha. */
export function AvisoSupresion({ s }: { s: Supresion }) {
  return (
    <Aviso tono="rojo" icono={<TriangleAlert className="size-5" />} titulo={`En supresión por ${s.medicamentos.join(" y ")}`}>
      {s.leche && <p>Su leche no se puede entregar hasta el {fmtFecha(s.leche)}.</p>}
      {s.carne && <p>No puede ir a matadero hasta el {fmtFecha(s.carne)}.</p>}
    </Aviso>
  );
}
