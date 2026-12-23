"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { SelectorCrias } from "@/components/SelectorCrias";
import { useAvisos } from "@/components/interactivos";
import { TriangleAlert } from "lucide-react";
import {
  Aviso,
  Boton,
  Campo,
  Contenido,
  Encabezado,
  ErrorCarga,
  Esqueleto,
  Segmentado,
  Tarjeta,
  claseInput,
} from "@/components/ui";
import { CLAVE_SELECCION_VENTA } from "@/lib/config";
import { apuntarDiario, enLotes, mensajeError, traerCriasEnFinca } from "@/lib/datos";
import { fmtFecha, hoyISO, validarFecha } from "@/lib/fechas";
import { cn, eur, nombrePropio, plural } from "@/lib/formato";
import { useCarga } from "@/lib/hooks";
import { db } from "@/lib/supabase/client";
import { animalesEnSupresion, traerTratamientos } from "@/lib/tratamientos";

type Modo = "cabeza" | "total";

/** Reparte un total entre n animales en céntimos exactos. */
function repartir(total: number, n: number) {
  const centimos = Math.round(total * 100);
  const base = Math.floor(centimos / n);
  const resto = centimos - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i < resto ? 1 : 0)) / 100);
}

export default function VentaLote() {
  const router = useRouter();
  const avisar = useAvisos();
  const [seleccion, setSeleccion] = useState<Set<number>>(new Set());
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const sb = db();
    const [crias, tratamientos, clientes] = await Promise.all([
      traerCriasEnFinca(sb),
      traerTratamientos(sb),
      sb.from("crias").select("cliente_venta").not("cliente_venta", "is", null).order("fecha_venta", { ascending: false }).limit(1000),
    ]);
    // Crías ya marcadas en "Dar salida"
    const marcadas = sessionStorage.getItem(CLAVE_SELECCION_VENTA);
    if (marcadas) {
      sessionStorage.removeItem(CLAVE_SELECCION_VENTA);
      const ids = new Set(JSON.parse(marcadas) as number[]);
      setSeleccion(new Set(crias.filter((c) => ids.has(c.id)).map((c) => c.id)));
    }
    return { crias, tratamientos, clientes: [...new Set((clientes.data ?? []).map((c) => nombrePropio(c.cliente_venta)).filter(Boolean))] };
  });

  const [cliente, setCliente] = useState("");
  const [fecha, setFecha] = useState(hoyISO());
  const [modo, setModo] = useState<Modo>("cabeza");
  const [importe, setImporte] = useState("");
  const [errores, setErrores] = useState<Record<string, string | null>>({});
  const [guardando, setGuardando] = useState(false);

  const crias = useMemo(() => datos?.crias ?? [], [datos]);
  const n = seleccion.size;
  const valor = Number(importe.replace(",", ".")) || 0;
  const total = modo === "cabeza" ? valor * n : valor;
  const porCabeza = n ? total / n : 0;

  // Crías con carne en supresión el día de la venta
  const supresion = useMemo(() => animalesEnSupresion(datos?.tratamientos ?? [], [], fecha || hoyISO()).crias, [datos, fecha]);
  const bloqueadas = crias.filter((c) => seleccion.has(c.id) && supresion.get(c.id)?.carne);
  const claveBloqueo = `${fecha}|${bloqueadas.map((c) => c.id).join()}`;
  const [aceptado, setAceptado] = useState("");

  const vender = async () => {
    const elegidas = crias.filter((c) => seleccion.has(c.id));
    const masJoven = elegidas.map((c) => c.fecha_nacimiento).sort().at(-1);
    const err = {
      seleccion: n ? null : "Marca al menos una cría",
      cliente: cliente.trim() ? null : "Pon el cliente",
      importe: valor > 0 ? null : "Pon el precio",
      fecha: validarFecha(fecha) ?? (masJoven && fecha < masJoven ? `Hay crías nacidas después (${fmtFecha(masJoven)})` : null),
    };
    setErrores(err);
    if (Object.values(err).some(Boolean)) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (bloqueadas.length > 0 && aceptado !== claveBloqueo) {
      setAceptado(claveBloqueo); // hay que pulsar otra vez para venderlas igualmente
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setGuardando(true);
    const sb = db();
    const nombre = nombrePropio(cliente);
    const precios = modo === "cabeza" ? elegidas.map(() => Math.round(valor * 100) / 100) : repartir(valor, elegidas.length);
    // Agrupar por precio para hacer el mínimo de actualizaciones
    const porPrecio = new Map<number, number[]>();
    elegidas.forEach((c, i) => porPrecio.set(precios[i], [...(porPrecio.get(precios[i]) ?? []), c.id]));
    try {
      for (const [precio, ids] of porPrecio) {
        for (const lote of enLotes(ids)) {
          const { error } = await sb
            .from("crias")
            .update({ destino: "Venta", cliente_venta: nombre, precio_venta: precio, fecha_venta: fecha })
            .in("id", lote)
            .is("destino", null); // por si alguien la gestionó mientras tanto
          if (error) throw error;
        }
      }
      await apuntarDiario(
        sb,
        elegidas.map((c, i) => ({ tipo: "Venta", crotal_animal: c.crotal_nacimiento, descripcion: `Movimiento: Venta - Cliente: ${nombre} - ${precios[i]} € (lote de ${elegidas.length})` })),
      );
      avisar(`Vendidas ${elegidas.length} crías a ${nombre} por ${eur(total)}`);
      router.push("/ventas");
    } catch (e) {
      avisar(mensajeError(e), "error");
      setGuardando(false);
    }
  };

  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />;

  return (
    <>
      <Encabezado titulo="Vender corderos" subtitulo="Venta de un lote a un cliente" atras="/ventas" />
      {cargando ? (
        <Esqueleto filas={6} />
      ) : (
        <Contenido className="pb-24">
          {bloqueadas.length > 0 && (
            <Aviso tono="rojo" icono={<TriangleAlert className="size-5" />} titulo={`${plural(bloqueadas.length, "cría")} en supresión: no ${bloqueadas.length === 1 ? "puede" : "pueden"} ir a matadero`}>
              <p>{bloqueadas.map((c) => `${c.crotal_nacimiento} (libre el ${fmtFecha(supresion.get(c.id)?.carne)})`).join(", ")}</p>
              <button type="button" className="mt-1 font-semibold underline" onClick={() => setSeleccion(new Set([...seleccion].filter((id) => !supresion.get(id)?.carne)))}>
                Quitarlas de la venta
              </button>
              {aceptado === claveBloqueo && <p className="mt-2 font-semibold">Si las vendes para vida, pulsa otra vez en Vender.</p>}
            </Aviso>
          )}
          <Tarjeta className="space-y-4 p-4">
            <Campo etiqueta="Cliente" htmlFor="v-cliente" error={errores.cliente}>
              <input id="v-cliente" className={claseInput} list="v-clientes" value={cliente} onChange={(e) => setCliente(e.target.value)} aria-invalid={!!errores.cliente} />
              <datalist id="v-clientes">
                {datos?.clientes.map((c) => <option key={c} value={c} />)}
              </datalist>
            </Campo>
            <Campo etiqueta="Fecha de venta" htmlFor="v-fecha" error={errores.fecha}>
              <input id="v-fecha" type="date" className={claseInput} value={fecha} max={hoyISO()} onChange={(e) => setFecha(e.target.value)} aria-invalid={!!errores.fecha} />
            </Campo>
            <Campo etiqueta="Precio" error={errores.importe}>
              <div className="space-y-2">
                <Segmentado
                  valor={modo}
                  onCambio={setModo}
                  opciones={[
                    { valor: "cabeza", etiqueta: "Por cabeza" },
                    { valor: "total", etiqueta: "Total del lote" },
                  ]}
                />
                <div className="relative">
                  <input inputMode="decimal" className={cn(claseInput, "pr-10")} value={importe} onChange={(e) => setImporte(e.target.value)} placeholder="0,00" aria-label="Importe en euros" aria-invalid={!!errores.importe} />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500">€</span>
                </div>
              </div>
            </Campo>
          </Tarjeta>

          <SelectorCrias crias={crias} seleccion={seleccion} onCambio={setSeleccion} error={errores.seleccion} marcas={new Map([...supresion].filter(([, s]) => s.carne).map(([id]) => [id, "En supresión"]))} />
        </Contenido>
      )}

      {!cargando && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-gray-200 bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold text-gray-900">
                {n} {n === 1 ? "cría" : "crías"} · {eur(total)}
              </p>
              {n > 0 && valor > 0 && <p className="text-gray-500">{eur(porCabeza)} por cabeza</p>}
            </div>
            <Boton tam="lg" onClick={vender} cargando={guardando} disabled={n === 0}>
              Vender
            </Boton>
          </div>
        </div>
      )}
    </>
  );
}
