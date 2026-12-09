"use client";
import Link from "next/link";
import { useMemo } from "react";
import { CircleCheck } from "lucide-react";
import { Aviso, Contenido, Encabezado, ErrorCarga, Esqueleto, Insignia, Seccion, Tarjeta } from "@/components/ui";
import { traerCrias, traerIncidencias, traerMadres } from "@/lib/datos";
import { agrupar } from "@/lib/estadisticas";
import { useCarga } from "@/lib/hooks";
import { detectarProblemas } from "@/lib/revision";
import { db } from "@/lib/supabase/client";

export default function RevisarDatos() {
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const sb = db();
    const [madres, crias, incidencias] = await Promise.all([traerMadres(sb), traerCrias(sb), traerIncidencias(sb)]);
    return detectarProblemas(madres, crias, incidencias);
  });
  const grupos = useMemo(() => [...agrupar(datos ?? [], (p) => p.grupo)], [datos]);

  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />;

  return (
    <>
      <Encabezado titulo="Revisar datos" subtitulo={cargando ? "Analizando…" : `${datos?.length ?? 0} posibles errores`} atras="/" />
      {cargando ? (
        <Esqueleto filas={6} />
      ) : (
        <Contenido>
          {grupos.length === 0 ? (
            <Aviso tono="verde" icono={<CircleCheck className="size-5" />} titulo="Todo correcto">
              No se han encontrado datos sospechosos.
            </Aviso>
          ) : (
            <p className="px-1 text-sm text-gray-600">Toca un enlace para abrir la ficha y corregirlo con «Editar». Al volver, la lista se actualiza.</p>
          )}
          {grupos.map(([grupo, problemas]) => (
            <Seccion key={grupo} titulo={<>{grupo} <span className="font-normal text-gray-500">({problemas.length})</span></>}>
              <Tarjeta className="divide-y divide-gray-100 overflow-hidden">
                {problemas.slice(0, 60).map((p) => (
                  <div key={p.clave} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
                    <p className="min-w-0 flex-1 text-sm text-gray-800">{p.texto}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {p.enlaces.map((e) => (
                        <Link key={e.href} href={e.href}>
                          <Insignia tono={p.tono} className="hover:underline">
                            {e.texto.length > 16 ? `…${e.texto.slice(-8)}` : e.texto} →
                          </Insignia>
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
                {problemas.length > 60 && <p className="px-4 py-3 text-sm text-gray-500">Y {problemas.length - 60} más…</p>}
              </Tarjeta>
            </Seccion>
          ))}
        </Contenido>
      )}
    </>
  );
}
