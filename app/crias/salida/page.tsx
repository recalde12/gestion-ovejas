"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ComponentType } from "react";
import { DoorOpen, Gift, HeartCrack, Tag, Undo2 } from "lucide-react";
import { SelectorCrias } from "@/components/SelectorCrias";
import { IconoOveja } from "@/components/iconos";
import { Hoja, useAvisos } from "@/components/interactivos";
import { Aviso, Boton, Campo, Contenido, Encabezado, ErrorCarga, Esqueleto, claseInput } from "@/components/ui";
import { CLAVE_SELECCION_VENTA, etiquetaDestino } from "@/lib/config";
import { apuntarDiario, enLotes, mensajeError, traerCriasEnFinca, type CriaEnFinca } from "@/lib/datos";
import { fmtFecha } from "@/lib/fechas";
import { cn, plural } from "@/lib/formato";
import { useCarga } from "@/lib/hooks";
import { db } from "@/lib/supabase/client";

type Salida = "Recria" | "Salida" | "Baja" | "Regalo" | "Venta";

const OPCIONES: { valor: Salida; titulo: string; texto: string; Icono: ComponentType<{ className?: string }>; color: string }[] = [
  { valor: "Recria", titulo: "Se quedaron de madres", texto: "Ya son ovejas del rebaño, aunque no se sepa qué ficha es la de cada una", Icono: IconoOveja, color: "text-violet-700 bg-violet-50" },
  { valor: "Salida", titulo: "Ya no están", texto: "No se sabe si se vendieron o murieron. No cuenta como venta ni como baja", Icono: DoorOpen, color: "text-gray-700 bg-gray-100" },
  { valor: "Venta", titulo: "Vendidas", texto: "Sabes el cliente y el precio", Icono: Tag, color: "text-emerald-700 bg-emerald-50" },
  { valor: "Baja", titulo: "Murieron", texto: "Cuenta en la mortalidad de cada madre", Icono: HeartCrack, color: "text-red-700 bg-red-50" },
  { valor: "Regalo", titulo: "Regaladas", texto: "Salieron sin cobrar", Icono: Gift, color: "text-amber-700 bg-amber-50" },
];

const esMacho = (c: CriaEnFinca) => c.sexo?.toUpperCase() === "MACHO";

/** "54 hembras" · "3 hembras y 2 machos" */
function resumenSexos(hembras: number, machos: number) {
  return [hembras > 0 && plural(hembras, "hembra"), machos > 0 && plural(machos, "macho")].filter(Boolean).join(" y ");
}

export default function SalidaPorGrupos() {
  const router = useRouter();
  const avisar = useAvisos();
  const { datos, error, cargando, recargar } = useCarga(() => traerCriasEnFinca(db()));
  const [seleccion, setSeleccion] = useState<Set<number>>(new Set());
  const [abierta, setAbierta] = useState(false);
  const [destino, setDestino] = useState<Salida | null>(null);
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [ultima, setUltima] = useState<{ destino: Exclude<Salida, "Venta">; crias: CriaEnFinca[] } | null>(null);

  const crias = useMemo(() => datos ?? [], [datos]);
  const elegidas = useMemo(() => crias.filter((c) => seleccion.has(c.id)), [crias, seleccion]);
  const machos = elegidas.filter(esMacho).length;
  const fechas = elegidas.map((c) => c.fecha_nacimiento).filter(Boolean).sort();

  const confirmar = async () => {
    if (!destino || elegidas.length === 0) return;
    if (destino === "Venta") {
      sessionStorage.setItem(CLAVE_SELECCION_VENTA, JSON.stringify(elegidas.map((c) => c.id)));
      router.push("/ventas/nueva");
      return;
    }
    setGuardando(true);
    const sb = db();
    const hechas: number[] = [];
    try {
      for (const ids of enLotes(elegidas.map((c) => c.id))) {
        // Solo las que siguen en finca, por si otra persona las gestionó mientras tanto
        const { data, error } = await sb.from("crias").update({ destino }).in("id", ids).is("destino", null).select("id");
        if (error) throw error;
        hechas.push(...(data ?? []).map((x) => x.id as number));
      }
    } catch (e) {
      avisar(hechas.length ? `Se guardaron ${hechas.length} y luego falló: ${mensajeError(e)}` : mensajeError(e), "error");
      if (!hechas.length) {
        setGuardando(false);
        return;
      }
    }
    const guardadas = elegidas.filter((c) => hechas.includes(c.id));
    await apuntarDiario(
      sb,
      guardadas.map((c) => ({ tipo: destino, crotal_animal: c.crotal_nacimiento, descripcion: `Movimiento en grupo (${guardadas.length}): ${etiquetaDestino(destino)}${nota.trim() ? ` - ${nota.trim()}` : ""}` })),
    );
    setGuardando(false);
    setAbierta(false);
    setDestino(null);
    setNota("");
    setSeleccion(new Set());
    setUltima({ destino, crias: guardadas });
    window.scrollTo({ top: 0, behavior: "smooth" });
    recargar();
  };

  const deshacer = async () => {
    if (!ultima) return;
    setGuardando(true);
    const sb = db();
    let n = 0;
    try {
      for (const ids of enLotes(ultima.crias.map((c) => c.id))) {
        const { data, error } = await sb.from("crias").update({ destino: null }).in("id", ids).eq("destino", ultima.destino).select("id");
        if (error) throw error;
        n += data?.length ?? 0;
      }
      await apuntarDiario(sb, ultima.crias.map((c) => ({ tipo: "Finca", crotal_animal: c.crotal_nacimiento, descripcion: `Movimiento: se deshace la salida en grupo (${etiquetaDestino(ultima.destino)})` })));
      avisar(`${plural(n, "cría")} de vuelta en finca`);
      setUltima(null);
    } catch (e) {
      avisar(mensajeError(e), "error");
    }
    setGuardando(false);
    recargar();
  };

  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />;

  return (
    <>
      <Encabezado titulo="Dar salida" subtitulo={cargando ? "Cargando…" : `${plural(crias.length, "cría")} en finca`} atras="/crias" />
      {cargando ? (
        <Esqueleto filas={6} />
      ) : (
        <Contenido className="pb-24">
          {ultima ? (
            <Aviso tono="verde" titulo={`${plural(ultima.crias.length, "cría")}: ${etiquetaDestino(ultima.destino).toLowerCase()}`}>
              <button type="button" onClick={deshacer} disabled={guardando} className="mt-1 inline-flex items-center gap-1.5 font-semibold underline disabled:opacity-50">
                <Undo2 className="size-4" /> Deshacer
              </button>
            </Aviso>
          ) : (
            <p className="px-1 text-sm text-gray-600">Marca las crías que ya no son corderos en finca (por año, por sexo o una a una) y di qué pasó con ellas.</p>
          )}
          <SelectorCrias crias={crias} seleccion={seleccion} onCambio={setSeleccion} />
        </Contenido>
      )}

      {elegidas.length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-gray-200 bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold text-gray-900">{plural(elegidas.length, "cría")}</p>
              <p className="text-gray-500">{resumenSexos(elegidas.length - machos, machos)}</p>
            </div>
            <Boton tam="lg" onClick={() => setAbierta(true)}>
              Dar salida
            </Boton>
          </div>
        </div>
      )}

      <Hoja abierta={abierta} onCerrar={() => setAbierta(false)} titulo={`¿Qué pasó con ${elegidas.length === 1 ? "esta cría" : `estas ${elegidas.length} crías`}?`}>
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            {resumenSexos(elegidas.length - machos, machos)}
            {fechas.length > 0 && `, con nacimiento entre el ${fmtFecha(fechas[0])} y el ${fmtFecha(fechas.at(-1))}`}
          </p>
          <div className="space-y-2" role="radiogroup" aria-label="Qué pasó">
            {OPCIONES.map(({ valor, titulo, texto, Icono, color }) => (
              <button
                key={valor}
                type="button"
                role="radio"
                aria-checked={destino === valor}
                onClick={() => setDestino(valor)}
                className={cn("flex w-full items-center gap-3 rounded-2xl border-2 bg-white p-3 text-left transition-colors", destino === valor ? "border-emerald-600 ring-4 ring-emerald-600/10" : "border-gray-200 hover:border-gray-300")}
              >
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", color)}>
                  <Icono className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-gray-900">{titulo}</span>
                  <span className="block text-xs text-gray-500">{texto}</span>
                </span>
              </button>
            ))}
          </div>
          {destino === "Recria" && machos > 0 && (
            <Aviso tono="ambar">
              Hay {plural(machos, "macho")} en la selección y no {machos === 1 ? "puede" : "pueden"} quedarse de madre. Quítalos con el filtro de sexo.
            </Aviso>
          )}
          {destino && destino !== "Venta" && (
            <Campo etiqueta="Nota (opcional)" htmlFor="nota-salida">
              <input id="nota-salida" className={claseInput} value={nota} onChange={(e) => setNota(e.target.value)} />
            </Campo>
          )}
          <Boton tam="lg" className="w-full" disabled={!destino || (destino === "Recria" && machos > 0)} cargando={guardando} onClick={confirmar}>
            {destino === "Venta" ? "Poner cliente y precio" : `Guardar ${plural(elegidas.length, "cría")}`}
          </Boton>
        </div>
      </Hoja>
    </>
  );
}
