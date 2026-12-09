"use client";
import { Aviso, Boton } from "@/components/ui";

export default function ErrorGlobal({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="px-4 pt-10">
      <Aviso tono="rojo" titulo="Algo ha fallado">
        <p>{error.message || "Error inesperado."}</p>
      </Aviso>
      <Boton className="mt-4 w-full" onClick={reset}>
        Reintentar
      </Boton>
    </div>
  );
}
