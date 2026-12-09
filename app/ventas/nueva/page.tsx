"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Baby, Check } from "lucide-react";
import { Crotal, IconoSexo } from "@/components/Crotal";
import { useAvisos } from "@/components/interactivos";
import {
  Boton,
  Buscador,
  Campo,
  Contenido,
  Encabezado,
  ErrorCarga,
  Esqueleto,
  Segmentado,
  Tarjeta,
  Vacio,
  claseInput,
} from "@/components/ui";
import { coincideCrotal, normalizarCrotal } from "@/lib/crotal";
import { apuntarDiario, mensajeError, traerMadres, traerTodo } from "@/lib/datos";
import { edadTexto, fmtFecha, hoyISO, validarFecha } from "@/lib/fechas";
import { cn, eur, nombrePropio } from "@/lib/formato";
import { useCarga } from "@/lib/hooks";
import { db } from "@/lib/supabase/client";
import type { Cria } from "@/lib/tipos";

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
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const sb = db();
    const [enFinca, madres, clientes] = await Promise.all([
      traerTodo<Cria>((d, h) => sb.from("crias").select("*").is("destino", null).order("id").range(d, h) as unknown as PromiseLike<{ data: Cria[] | null; error: null }>),
      traerMadres(sb, "id, numero_crotal_adulto"),
      sb.from("crias").select("cliente_venta").not("cliente_venta", "is", null).order("fecha_venta", { ascending: false }).limit(1000),
    ]);
    const porId = new Map(madres.map((m) => [m.id, m.numero_crotal_adulto]));
    return {
      crias: enFinca
        .map((c) => ({ ...c, crotalMadre: porId.get(c.id_madre_vinculada) ?? "" }))
        .sort((a, b) => (a.fecha_nacimiento ?? "").localeCompare(b.fecha_nacimiento ?? "")),
      clientes: [...new Set((clientes.data ?? []).map((c) => nombrePropio(c.cliente_venta)).filter(Boolean))],
    };
  });

  const [seleccion, setSeleccion] = useState<Set<number>>(new Set());
  const [busqueda, setBusqueda] = useState("");
  const [sexo, setSexo] = useState<"TODOS" | "MACHO" | "HEMBRA">("TODOS");
  const [cliente, setCliente] = useState("");
  const [fecha, setFecha] = useState(hoyISO());
  const [modo, setModo] = useState<Modo>("cabeza");
  const [importe, setImporte] = useState("");
  const [errores, setErrores] = useState<Record<string, string | null>>({});
  const [guardando, setGuardando] = useState(false);

  const crias = useMemo(() => datos?.crias ?? [], [datos]);
  const visibles = useMemo(() => {
    const q = normalizarCrotal(busqueda);
    return crias.filter(
      (c) =>
        (sexo === "TODOS" || c.sexo?.toUpperCase() === sexo) &&
        (!q || coincideCrotal(c.crotal_nacimiento, q) || coincideCrotal(c.crotalMadre, q)),
    );
  }, [crias, busqueda, sexo]);

  const n = seleccion.size;
  const valor = Number(importe.replace(",", ".")) || 0;
  const total = modo === "cabeza" ? valor * n : valor;
  const porCabeza = n ? total / n : 0;

  const alternar = (id: number) =>
    setSeleccion((s) => {
      const nueva = new Set(s);
      if (nueva.has(id)) nueva.delete(id);
      else nueva.add(id);
      return nueva;
    });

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

    setGuardando(true);
    const sb = db();
    const nombre = nombrePropio(cliente);
    const precios = modo === "cabeza" ? elegidas.map(() => Math.round(valor * 100) / 100) : repartir(valor, elegidas.length);
    // Agrupar por precio para hacer el mínimo de actualizaciones
    const porPrecio = new Map<number, number[]>();
    elegidas.forEach((c, i) => porPrecio.set(precios[i], [...(porPrecio.get(precios[i]) ?? []), c.id]));
    try {
      for (const [precio, ids] of porPrecio) {
        for (let i = 0; i < ids.length; i += 300) {
          const { error } = await sb
            .from("crias")
            .update({ destino: "Venta", cliente_venta: nombre, precio_venta: precio, fecha_venta: fecha })
            .in("id", ids.slice(i, i + 300))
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

          <div className="space-y-3">
            <div className="flex items-end justify-between px-1">
              <p className="text-sm font-semibold text-gray-700">
                Crías en finca <span className="font-normal text-gray-500">({crias.length})</span>
              </p>
              <div className="flex gap-3 text-sm font-medium">
                <button type="button" className="text-emerald-700 hover:underline" onClick={() => setSeleccion(new Set([...seleccion, ...visibles.map((c) => c.id)]))}>
                  Marcar visibles
                </button>
                {n > 0 && (
                  <button type="button" className="text-gray-600 hover:underline" onClick={() => setSeleccion(new Set())}>
                    Desmarcar
                  </button>
                )}
              </div>
            </div>
            {errores.seleccion && <p className="px-1 text-sm text-red-600">{errores.seleccion}</p>}
            <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Crotal de la cría o de la madre" />
            <Segmentado
              valor={sexo}
              onCambio={setSexo}
              opciones={[
                { valor: "TODOS", etiqueta: "Todas" },
                { valor: "MACHO", etiqueta: <><IconoSexo sexo="Macho" /> Machos</> },
                { valor: "HEMBRA", etiqueta: <><IconoSexo sexo="Hembra" /> Hembras</> },
              ]}
            />
            {visibles.length === 0 ? (
              <Vacio icono={<Baby className="size-10" />} titulo="No hay crías en finca con estos filtros" />
            ) : (
              <Tarjeta className="divide-y divide-gray-100 overflow-hidden">
                {visibles.map((c) => {
                  const marcada = seleccion.has(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="checkbox"
                      aria-checked={marcada}
                      onClick={() => alternar(c.id)}
                      className={cn("flex w-full items-center gap-3 px-4 py-3 text-left", marcada ? "bg-emerald-50" : "hover:bg-gray-50")}
                    >
                      <span className={cn("grid size-6 shrink-0 place-items-center rounded-md border-2", marcada ? "border-emerald-700 bg-emerald-700 text-white" : "border-gray-300 bg-white")}>
                        {marcada && <Check className="size-4" />}
                      </span>
                      <IconoSexo sexo={c.sexo} />
                      <span className="min-w-0 flex-1">
                        <Crotal valor={c.crotal_nacimiento} tam="sm" />
                        <span className="block text-sm text-gray-500">
                          {edadTexto(c.fecha_nacimiento)} · de …{c.crotalMadre.slice(-5)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </Tarjeta>
            )}
          </div>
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
