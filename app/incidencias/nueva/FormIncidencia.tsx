"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { BuscadorMadre } from "@/components/BuscadorMadre";
import { useAvisos } from "@/components/interactivos";
import { Aviso, Boton, Campo, Contenido, Encabezado, claseInput } from "@/components/ui";
import { TIPOS_BAJA, TIPOS_INCIDENCIA, normalizarTipo } from "@/lib/config";
import { mensajeError } from "@/lib/datos";
import { fmtFecha, hoyISO, validarFecha } from "@/lib/fechas";
import { cn } from "@/lib/formato";
import { useCarga } from "@/lib/hooks";
import { calcularParto, tipoReproductivo } from "@/lib/reproduccion";
import { db } from "@/lib/supabase/client";
import type { Madre } from "@/lib/tipos";
import { supresionEn, traerTratamientos, tratamientosDeMadre } from "@/lib/tratamientos";

const LOTE = 500;

export function FormIncidencia({ madreInicial, tipoInicial }: { madreInicial?: number; tipoInicial?: string }) {
  const router = useRouter();
  const avisar = useAvisos();
  const [madres, setMadres] = useState<Madre[]>([]);
  const [tipo, setTipo] = useState(tipoInicial && TIPOS_INCIDENCIA.includes(tipoInicial) ? tipoInicial : "");
  const [otro, setOtro] = useState(tipoInicial && !TIPOS_INCIDENCIA.includes(tipoInicial) ? tipoInicial : "");
  const [fecha, setFecha] = useState(hoyISO());
  const [comentarios, setComentarios] = useState("");
  const [errores, setErrores] = useState<Record<string, string | null>>({});
  const [guardando, setGuardando] = useState(false);

  const tipoFinal = normalizarTipo(tipo === "OTRO" ? otro : tipo);
  const esBaja = TIPOS_BAJA.includes(tipoFinal);
  const repro = tipoReproductivo(tipoFinal);
  const parto = repro && !validarFecha(fecha) ? calcularParto(repro, fecha) : null;

  const { datos: tratamientos = [] } = useCarga(() => traerTratamientos(db()));
  const enSupresion =
    tipoFinal === "VENTA"
      ? madres.flatMap((m) => {
          const hasta = supresionEn(tratamientosDeMadre(m, tratamientos), fecha)?.carne;
          return hasta ? [`…${m.numero_crotal_adulto.slice(-5)} (${fmtFecha(hasta)})`] : [];
        })
      : [];

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = {
      madres: madres.length ? null : "Elige al menos una madre",
      tipo: tipoFinal ? null : "Elige el tipo",
      fecha: validarFecha(fecha),
    };
    setErrores(err);
    if (Object.values(err).some(Boolean)) return;

    setGuardando(true);
    const sb = db();
    try {
      const filas = madres.map((m) => ({
        id_madre_vinculada: m.id,
        crotal_madre: m.numero_crotal_adulto,
        tipo_incidencia: tipoFinal,
        fecha_incidencia: fecha,
        comentarios: comentarios.trim() || null,
      }));
      for (let i = 0; i < filas.length; i += LOTE) {
        const { error } = await sb.from("incidencias").insert(filas.slice(i, i + LOTE));
        if (error) throw error;
      }
      if (esBaja) {
        const ids = madres.map((m) => m.id);
        for (let i = 0; i < ids.length; i += LOTE) {
          const { error } = await sb.from("madres").update({ estado: "Inactiva" }).in("id", ids.slice(i, i + LOTE));
          if (error) throw error;
        }
      }
      avisar(
        madres.length === 1
          ? `${tipoFinal} registrada para ${madres[0].numero_crotal_adulto}`
          : `${tipoFinal} registrada para ${madres.length} madres`,
      );
      router.push(madres.length === 1 && madreInicial ? `/madres/${madres[0].id}` : "/incidencias");
    } catch (e) {
      avisar(mensajeError(e), "error");
      setGuardando(false);
    }
  };

  return (
    <>
      <Encabezado titulo="Nueva incidencia" subtitulo="A una madre o a un lote" atras={madreInicial ? `/madres/${madreInicial}` : "/incidencias"} />
      <Contenido>
        <form onSubmit={guardar} className="space-y-5">
          <Campo etiqueta={`Madres${madres.length > 1 ? ` (${madres.length})` : ""}`} error={errores.madres} ayuda="Puedes añadir varias para registrar un tratamiento a todo un lote">
            <BuscadorMadre seleccionadas={madres} onCambio={setMadres} multiple idInicial={madreInicial} autoFocus={!madreInicial} />
          </Campo>

          <Campo etiqueta="Tipo" error={errores.tipo}>
            <div className="flex flex-wrap gap-2">
              {[...TIPOS_INCIDENCIA, "OTRO"].map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={tipo === t}
                  onClick={() => setTipo(t)}
                  className={cn(
                    "h-10 rounded-full border px-4 text-sm font-medium transition-colors",
                    tipo === t ? "border-emerald-700 bg-emerald-700 text-white" : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50",
                  )}
                >
                  {t === "OTRO" ? "Otro…" : t.charAt(0) + t.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
            {tipo === "OTRO" && (
              <input className={cn(claseInput, "mt-2")} value={otro} onChange={(e) => setOtro(e.target.value)} placeholder="Escribe el tipo" autoCapitalize="characters" autoFocus />
            )}
            <p className="mt-2 text-sm text-gray-500">
              ¿Les has dado un medicamento? <Link href={madreInicial ? `/tratamientos/nuevo?madre=${madreInicial}` : "/tratamientos/nuevo"} className="font-medium text-emerald-700 hover:underline">Apúntalo como tratamiento</Link>
            </p>
          </Campo>

          {enSupresion.length > 0 && (
            <Aviso tono="rojo" icono={<TriangleAlert className="size-5" />} titulo="En supresión: no pueden ir a matadero">
              {enSupresion.join(", ")}. Entre paréntesis, el día en que quedan libres.
            </Aviso>
          )}

          {esBaja && (
            <Aviso tono="ambar">
              {madres.length > 1 ? `Las ${madres.length} madres pasarán` : "La madre pasará"} a <strong>baja</strong> y dejarán de contar en el censo activo.
            </Aviso>
          )}

          <Campo etiqueta="Fecha" htmlFor="fecha" error={errores.fecha}>
            <input id="fecha" type="date" className={claseInput} value={fecha} max={hoyISO()} onChange={(e) => setFecha(e.target.value)} aria-invalid={!!errores.fecha} />
          </Campo>

          {parto && (
            <Aviso tono="verde" titulo={`Parto previsto hacia el ${fmtFecha(parto.probable)}`}>
              Entre el {fmtFecha(parto.desde)} y el {fmtFecha(parto.hasta)}. {repro === "ESPONJAS" ? "La fecha debe ser la del día en que se ponen las esponjas." : "La fecha debe ser la de la cubrición."}
            </Aviso>
          )}

          <Campo etiqueta="Observaciones (opcional)" htmlFor="com">
            <textarea id="com" rows={3} className={claseInput} value={comentarios} onChange={(e) => setComentarios(e.target.value)} placeholder="Ej.: cojera pata trasera, antibiótico 5 días…" />
          </Campo>

          <Boton type="submit" tam="lg" className="w-full" cargando={guardando} variante={esBaja ? "peligro" : "primario"}>
            {madres.length > 1 ? `Registrar a ${madres.length} madres` : "Registrar incidencia"}
          </Boton>
        </form>
      </Contenido>
    </>
  );
}
