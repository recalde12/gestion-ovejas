"use client";
import Link from "next/link";
import { useMemo } from "react";
import { ChevronDown, Tag } from "lucide-react";
import { IconoSexo } from "@/components/Crotal";
import {
  BotonEnlace,
  Buscador,
  Contenido,
  Encabezado,
  ErrorCarga,
  Esqueleto,
  Fichas,
  Lista,
  Seccion,
  Tarjeta,
  Vacio,
} from "@/components/ui";
import { traerTodo } from "@/lib/datos";
import { agrupar } from "@/lib/estadisticas";
import { fmtFecha, hoyISO, nombreMes } from "@/lib/fechas";
import { cn, eur, nombrePropio, num } from "@/lib/formato";
import { useCarga, useEstadoSesion } from "@/lib/hooks";
import { db } from "@/lib/supabase/client";
import type { Cria } from "@/lib/tipos";

export default function Ventas() {
  const { datos, error, cargando, recargar } = useCarga(() =>
    traerTodo<Cria>((d, h) =>
      db()
        .from("crias")
        .select("id, crotal_nacimiento, sexo, cliente_venta, precio_venta, fecha_venta, destino, id_madre_vinculada")
        .or("precio_venta.not.is.null,destino.eq.Venta")
        .order("id")
        .range(d, h) as unknown as PromiseLike<{ data: Cria[] | null; error: null }>,
    ),
  );

  const anioActual = hoyISO().slice(0, 4);
  const [anio, setAnio] = useEstadoSesion("ventas.anio", anioActual);
  const [cliente, setCliente] = useEstadoSesion("ventas.cliente", "");

  const ventas = useMemo(() => datos ?? [], [datos]);
  const anios = useMemo(() => [...new Set(ventas.map((v) => v.fecha_venta?.slice(0, 4)).filter(Boolean) as string[])].sort().reverse(), [ventas]);

  const filtradas = useMemo(() => {
    const q = cliente.trim().toLowerCase();
    return ventas
      .filter((v) => anio === "TODO" || v.fecha_venta?.startsWith(anio))
      .filter((v) => !q || (v.cliente_venta ?? "").toLowerCase().includes(q))
      .sort((a, b) => (b.fecha_venta ?? "").localeCompare(a.fecha_venta ?? ""));
  }, [ventas, anio, cliente]);

  const total = filtradas.reduce((s, v) => s + (Number(v.precio_venta) || 0), 0);
  const conPrecio = filtradas.filter((v) => v.precio_venta != null).length;

  const porMes = useMemo(() => {
    if (anio === "TODO") return null;
    return Array.from({ length: 12 }, (_, i) => {
      const mes = `${anio}-${String(i + 1).padStart(2, "0")}`;
      return filtradas.filter((v) => v.fecha_venta?.startsWith(mes)).reduce((s, v) => s + (Number(v.precio_venta) || 0), 0);
    });
  }, [filtradas, anio]);
  const maxMes = Math.max(1, ...(porMes ?? [0]));

  const clientes = useMemo(
    () =>
      [...agrupar(filtradas, (v) => nombrePropio(v.cliente_venta) || "Sin cliente")]
        .map(([nombre, lista]) => ({ nombre, n: lista.length, total: lista.reduce((s, v) => s + (Number(v.precio_venta) || 0), 0) }))
        .sort((a, b) => b.total - a.total),
    [filtradas],
  );

  const lotes = useMemo(
    () =>
      [...agrupar(filtradas, (v) => `${v.fecha_venta ?? ""}|${nombrePropio(v.cliente_venta)}`)].map(([clave, lista]) => {
        const [fecha, nombre] = clave.split("|");
        return { clave, fecha, nombre: nombre || "Sin cliente", lista, total: lista.reduce((s, v) => s + (Number(v.precio_venta) || 0), 0) };
      }),
    [filtradas],
  );

  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />;

  return (
    <>
      <Encabezado
        titulo="Ventas"
        subtitulo={anio === "TODO" ? "Todos los años" : `Año ${anio}`}
        acciones={
          <BotonEnlace href="/ventas/nueva" variante="fantasma" tam="sm" icono={<Tag className="size-4" />}>
            Vender
          </BotonEnlace>
        }
      />
      {cargando ? (
        <Esqueleto filas={6} />
      ) : (
        <Contenido>
          <Fichas
            etiqueta="Año"
            valor={anio}
            onCambio={setAnio}
            opciones={[...(anios.includes(anioActual) ? [] : [{ valor: anioActual, etiqueta: anioActual }]), ...anios.map((a) => ({ valor: a, etiqueta: a })), { valor: "TODO", etiqueta: "Todos" }]}
          />

          <div className="rounded-2xl bg-gray-900 p-5 text-white">
            <p className="text-sm text-gray-300">{cliente ? `Ventas a «${cliente}»` : "Total vendido"}</p>
            <p className="mt-1 text-4xl font-bold tabular-nums tracking-tight text-amber-300">{eur(total)}</p>
            <p className="mt-1 text-sm text-gray-300">
              {num(filtradas.length)} animales{conPrecio ? ` · media ${eur(total / conPrecio)}` : ""}
            </p>
          </div>

          {porMes && total > 0 && (
            <Tarjeta className="p-4">
              <p className="mb-3 text-sm font-medium text-gray-700">Por mes</p>
              <div className="flex h-28 items-end gap-1.5" role="img" aria-label="Ventas por mes">
                {porMes.map((v, i) => (
                  <div key={i} className="flex h-full flex-1 flex-col justify-end" title={`${nombreMes(i + 1)}: ${eur(v)}`}>
                    <div className={cn("w-full rounded-t-md", v ? "bg-amber-400" : "bg-gray-100")} style={{ height: `${(v / maxMes) * 100}%`, minHeight: 2 }} />
                  </div>
                ))}
              </div>
              <div className="mt-1.5 flex gap-1.5">
                {porMes.map((_, i) => (
                  <span key={i} className="flex-1 text-center text-[11px] text-gray-500">
                    {nombreMes(i + 1, true).charAt(0).toUpperCase()}
                  </span>
                ))}
              </div>
            </Tarjeta>
          )}

          <Buscador valor={cliente} onCambio={setCliente} placeholder="Filtrar por cliente" />

          {filtradas.length === 0 ? (
            <Vacio icono={<Tag className="size-10" />} titulo="No hay ventas" texto="Cambia el año o el filtro de cliente." />
          ) : (
            <>
              {!cliente && clientes.length > 1 && (
                <Seccion titulo="Clientes">
                  <Lista>
                    {clientes.slice(0, 6).map((c) => (
                      <button key={c.nombre} type="button" onClick={() => setCliente(c.nombre)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-gray-50">
                        <span className="flex-1 font-medium text-gray-900">{c.nombre}</span>
                        <span className="text-sm text-gray-500">{c.n} animales</span>
                        <span className="w-24 text-right font-semibold tabular-nums">{eur(c.total, 0)}</span>
                      </button>
                    ))}
                  </Lista>
                </Seccion>
              )}

              <Seccion titulo={`Ventas (${lotes.length} ${lotes.length === 1 ? "lote" : "lotes"})`}>
                <div className="space-y-2">
                  {lotes.map((l) => (
                    <details key={l.clave} className="group overflow-hidden rounded-2xl border border-gray-200 bg-white">
                      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-gray-50 [&::-webkit-details-marker]:hidden">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-gray-900">{l.nombre}</p>
                          <p className="text-sm text-gray-500">
                            {fmtFecha(l.fecha || null)} · {l.lista.length} {l.lista.length === 1 ? "animal" : "animales"}
                          </p>
                        </div>
                        <span className="font-semibold tabular-nums text-emerald-700">{eur(l.total)}</span>
                        <ChevronDown className="size-4 text-gray-400 transition-transform group-open:rotate-180" />
                      </summary>
                      <ul className="flex flex-wrap gap-1.5 border-t border-gray-100 px-4 py-3">
                        {l.lista.map((v) => (
                          <li key={v.id}>
                            <Link href={`/crias/${v.id}`} className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-sm tabular-nums hover:bg-gray-200">
                              <IconoSexo sexo={v.sexo} className="size-3.5" />
                              {v.crotal_nacimiento}
                              <span className="text-gray-500">{v.precio_venta != null ? eur(v.precio_venta) : "sin precio"}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ))}
                </div>
              </Seccion>
            </>
          )}
        </Contenido>
      )}
    </>
  );
}
