"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CamposTratamiento, type DatosTratamiento } from "../CamposTratamiento";
import { BuscadorMadre } from "@/components/BuscadorMadre";
import { SelectorCrias } from "@/components/SelectorCrias";
import { useAvisos } from "@/components/interactivos";
import { Campo, Contenido, Encabezado, ErrorCarga, Esqueleto, Segmentado, Tarjeta } from "@/components/ui";
import { enLotes, mensajeError, traerCriasEnFinca } from "@/lib/datos";
import { plural } from "@/lib/formato";
import { useCarga } from "@/lib/hooks";
import { db } from "@/lib/supabase/client";
import type { Madre } from "@/lib/tipos";
import { traerTratamientos, type Tratamiento } from "@/lib/tratamientos";

export function NuevoTratamiento({ madreInicial, criaInicial }: { madreInicial?: number; criaInicial?: number }) {
  const router = useRouter();
  const avisar = useAvisos();
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const sb = db();
    const [todos, crias] = await Promise.all([traerTratamientos(sb), traerCriasEnFinca(sb)]);
    return { todos, crias };
  });
  const [quien, setQuien] = useState<"madres" | "crias">(criaInicial ? "crias" : "madres");
  const [madres, setMadres] = useState<Madre[]>([]);
  const [crias, setCrias] = useState<Set<number>>(new Set(criaInicial ? [criaInicial] : []));
  const [falta, setFalta] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const volver = madreInicial ? `/madres/${madreInicial}` : criaInicial ? `/crias/${criaInicial}` : "/tratamientos";
  const n = quien === "madres" ? madres.length : crias.size;

  const guardar = async (campos: DatosTratamiento) => {
    if (n === 0) {
      setFalta(quien === "madres" ? "Elige al menos una oveja" : "Marca al menos una cría");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setGuardando(true);
    const filas: Omit<Tratamiento, "id">[] =
      quien === "madres" ? madres.map((m) => ({ ...campos, id_madre: m.id, id_cria: null })) : [...crias].map((id) => ({ ...campos, id_madre: null, id_cria: id }));
    let hechas = 0;
    for (const lote of enLotes(filas)) {
      const { error } = await db().from("tratamientos").insert(lote);
      if (error) {
        setGuardando(false);
        return avisar(hechas ? `Se guardaron ${hechas} y luego falló: ${mensajeError(error)}` : mensajeError(error), "error");
      }
      hechas += lote.length;
    }
    avisar(`${campos.medicamento} apuntado a ${quien === "madres" ? plural(n, "oveja") : plural(n, "cría")}`);
    router.push(volver);
  };

  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />;

  return (
    <>
      <Encabezado titulo="Nuevo tratamiento" subtitulo="Medicamento y plazos de supresión" atras={volver} />
      {cargando || !datos ? (
        <Esqueleto filas={5} />
      ) : (
        <Contenido>
          <Segmentado
            etiqueta="A quién"
            valor={quien}
            onCambio={(v) => {
              setQuien(v);
              setFalta(null);
            }}
            opciones={[
              { valor: "madres", etiqueta: "Ovejas" },
              { valor: "crias", etiqueta: "Crías" },
            ]}
          />
          {quien === "madres" ? (
            <Campo etiqueta={`Ovejas${madres.length > 1 ? ` (${madres.length})` : ""}`} error={falta}>
              <BuscadorMadre
                seleccionadas={madres}
                onCambio={(m) => {
                  setMadres(m);
                  setFalta(null);
                }}
                multiple
                idInicial={madreInicial}
              />
            </Campo>
          ) : (
            <details open={!criaInicial} className="rounded-2xl border border-gray-200 bg-white">
              <summary className="cursor-pointer px-4 py-3 font-medium text-gray-900">
                {crias.size ? plural(crias.size, "cría marcada", "crías marcadas") : "Elegir crías"}
              </summary>
              <div className="border-t border-gray-100 p-4">
                <SelectorCrias crias={datos.crias} seleccion={crias} onCambio={setCrias} error={falta} />
              </div>
            </details>
          )}
          <Tarjeta className="p-4">
            <CamposTratamiento
              key={quien}
              todos={datos.todos}
              conLeche={quien === "madres"}
              boton={n > 1 ? `Apuntar a ${n} animales` : "Apuntar tratamiento"}
              guardando={guardando}
              onGuardar={guardar}
            />
          </Tarjeta>
        </Contenido>
      )}
    </>
  );
}
