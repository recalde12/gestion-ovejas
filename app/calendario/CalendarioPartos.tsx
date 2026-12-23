"use client";
import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { CalendarDays, ChevronDown, Plus } from "lucide-react";
import { Crotal } from "@/components/Crotal";
import { Aviso, BotonEnlace, Contenido, Encabezado, ErrorCarga, Esqueleto, Insignia, Seccion, Segmentado, Tarjeta, Vacio } from "@/components/ui";
import { PLAZOS_PARTO, type TipoReproductivo } from "@/lib/config";
import { traerCrias, traerIncidencias, traerMadres } from "@/lib/datos";
import { agrupar } from "@/lib/estadisticas";
import { fmtFecha, hoyISO, lunesDe, mesAnio, rangoSemana, semanasHasta, sumarDias } from "@/lib/fechas";
import { cn, plural } from "@/lib/formato";
import { useCarga, useEstadoSesion } from "@/lib/hooks";
import { calendarioPartos, resultadosLotes, type ResultadoLote } from "@/lib/reproduccion";
import { db } from "@/lib/supabase/client";
import type { Madre } from "@/lib/tipos";

export type VistaCalendario = "fecha" | "historial" | "lotes";

const ORIGEN: Record<TipoReproductivo, string> = { ESPONJAS: "Esponjas", "CUBRICIÓN": "Cubrición" };

export function CalendarioPartos({ vistaInicial }: { vistaInicial?: VistaCalendario }) {
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const sb = db();
    const [madres, crias, incidencias] = await Promise.all([
      traerMadres(sb),
      traerCrias(sb, "id, id_madre_vinculada, fecha_nacimiento"),
      traerIncidencias(sb, "id, id_madre_vinculada, tipo_incidencia, fecha_incidencia"),
    ]);
    const hoy = hoyISO();
    return { hoy, ...calendarioPartos(madres, crias, incidencias, hoy), lotes: resultadosLotes(madres, crias, incidencias, hoy) };
  });
  const [vista, setVista] = useEstadoSesion<VistaCalendario>("calendario.vista", "fecha", vistaInicial);

  const semanas = useMemo(() => [...agrupar(datos?.previsiones ?? [], (p) => lunesDe(p.probable))], [datos]);
  const meses = useMemo(() => [...agrupar(datos?.porHistorial ?? [], (p) => p.probable.slice(0, 7))], [datos]);

  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />;

  return (
    <>
      <Encabezado
        titulo="Partos previstos"
        subtitulo={datos ? `${plural(datos.previsiones.length, "oveja")} con fecha prevista` : "Cargando…"}
        atras="/"
        acciones={
          <BotonEnlace href={`/incidencias/nueva?tipo=${encodeURIComponent("CUBRICIÓN")}`} variante="fantasma" tam="sm" icono={<Plus className="size-4" />}>
            Cubrición
          </BotonEnlace>
        }
      />
      {cargando || !datos ? (
        <Esqueleto filas={6} />
      ) : (
        <Contenido>
          <Segmentado
            etiqueta="Vista"
            valor={vista}
            onCambio={setVista}
            opciones={[
              { valor: "fecha", etiqueta: "Con fecha" },
              { valor: "historial", etiqueta: "Por historial" },
              { valor: "lotes", etiqueta: "Lotes" },
            ]}
          />

          {vista === "fecha" && (
            <>
              {semanas.length === 0 ? (
                <Vacio
                  icono={<CalendarDays className="size-10" />}
                  titulo="Ninguna oveja con fecha prevista"
                  texto="Apunta esponjas o una cubrición y aquí saldrá la semana en que pariría cada una."
                  accion={<BotonEnlace href="/incidencias/nueva">Apuntar</BotonEnlace>}
                />
              ) : (
                <Seccion titulo="Por semanas">
                  <div className="space-y-2">
                    {semanas.map(([lunes, lista]) => (
                      <Grupo key={lunes} abierto={lunes <= sumarDias(datos.hoy, 28)} titulo={rangoSemana(lunes)} detalle={semanasHasta(lunes, datos.hoy)} cuenta={lista.length}>
                        {lista.map((p) => (
                          <FilaOveja
                            key={p.madre.id}
                            madre={p.madre}
                            detalle={`${fmtFecha(p.probable)} · ${ORIGEN[p.origen].toLowerCase()} ${fmtFecha(p.fechaEvento)}`}
                            conBoton={p.desde <= sumarDias(datos.hoy, 14)}
                            insignia={p.estado === "en_fechas" ? <Insignia tono="ambar">En fechas</Insignia> : p.confirmada ? <Insignia tono="verde">Preñada</Insignia> : null}
                          />
                        ))}
                      </Grupo>
                    ))}
                  </div>
                  <p className="px-1 text-xs text-gray-500">
                    Se cuentan {PLAZOS_PARTO.ESPONJAS.dias} días desde que se ponen las esponjas y {PLAZOS_PARTO["CUBRICIÓN"].dias} desde la cubrición. Las que queden preñadas en el segundo celo parirán unos 17 días después.
                  </p>
                </Seccion>
              )}

              {datos.prenadasSinFecha.length > 0 && (
                <Grupo titulo="Preñadas sin fecha" detalle="Falta apuntar las esponjas o la cubrición" cuenta={datos.prenadasSinFecha.length}>
                  {datos.prenadasSinFecha.map((p) => (
                    <FilaOveja key={p.madre.id} madre={p.madre} detalle={`Ecografía del ${fmtFecha(p.eco)}`} />
                  ))}
                </Grupo>
              )}

              {datos.pasadas.length > 0 && (
                <Seccion titulo="Se pasó la fecha">
                  <Grupo titulo="Sin parto registrado" detalle="No quedaron preñadas o falta apuntar el parto" cuenta={datos.pasadas.length}>
                    {datos.pasadas.map((p) => (
                      <FilaOveja key={p.madre.id} madre={p.madre} detalle={`Se esperaba hacia el ${fmtFecha(p.probable)}`} />
                    ))}
                  </Grupo>
                </Seccion>
              )}
            </>
          )}

          {vista === "historial" && (
            <>
              <Aviso tono="ambar" titulo="Solo orientativo">
                Ovejas sin esponjas ni cubrición pendientes. Se supone que parirán un año después de su último parto, y eso solo acierta algo más de la mitad de las veces. Para tener fecha de verdad, apunta la cubrición.
              </Aviso>
              {meses.length === 0 ? (
                <Vacio icono={<CalendarDays className="size-10" />} titulo="Ninguna en los próximos meses" />
              ) : (
                <div className="space-y-2">
                  {meses.map(([mes, lista], n) => (
                    <Grupo key={mes} abierto={n === 0} titulo={<span className="capitalize">{mesAnio(mes)}</span>} cuenta={lista.length}>
                      {lista.map((p) => (
                        <FilaOveja key={p.madre.id} madre={p.madre} detalle={`Último parto: ${fmtFecha(p.ultimoParto)}`} />
                      ))}
                    </Grupo>
                  ))}
                </div>
              )}
            </>
          )}

          {vista === "lotes" &&
            (datos.lotes.length === 0 ? (
              <Vacio icono={<CalendarDays className="size-10" />} titulo="Aún no hay lotes" texto="Saldrán al apuntar esponjas o cubriciones." />
            ) : (
              <div className="space-y-3">
                {datos.lotes.map((l) => (
                  <TarjetaLote key={l.clave} l={l} />
                ))}
              </div>
            ))}
        </Contenido>
      )}
    </>
  );
}

function Grupo({ titulo, detalle, cuenta, abierto, children }: { titulo: ReactNode; detalle?: string; cuenta: number; abierto?: boolean; children: ReactNode }) {
  return (
    <details open={abierto} className="group overflow-hidden rounded-2xl border border-gray-200 bg-white">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-gray-50 [&::-webkit-details-marker]:hidden">
        <div className="min-w-0 flex-1">
          <p className="font-medium text-gray-900">{titulo}</p>
          {detalle && <p className="text-sm text-gray-500">{detalle}</p>}
        </div>
        <span className="text-xl font-bold tabular-nums text-gray-900">{cuenta}</span>
        <ChevronDown className="size-4 shrink-0 text-gray-400 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="divide-y divide-gray-100 border-t border-gray-100">{children}</ul>
    </details>
  );
}

/** `conBoton`: acceso directo a registrar el parto (solo cuando ya puede haber parido). */
function FilaOveja({ madre, detalle, insignia, conBoton = true }: { madre: Madre; detalle: string; insignia?: ReactNode; conBoton?: boolean }) {
  return (
    <li className="flex items-center gap-2 pr-3">
      <Link href={`/madres/${madre.id}`} className="min-w-0 flex-1 px-4 py-3 hover:bg-gray-50">
        <span className="flex flex-wrap items-center gap-2">
          <Crotal valor={madre.numero_crotal_adulto} tam="sm" />
          {insignia}
        </span>
        <span className="block text-sm text-gray-500">{detalle}</span>
      </Link>
      {conBoton && (
        <BotonEnlace href={`/partos/nuevo?madre=${madre.id}`} variante="secundario" tam="sm" className="shrink-0">
          Parió
        </BotonEnlace>
      )}
    </li>
  );
}

function TarjetaLote({ l }: { l: ResultadoLote }) {
  const partes = [
    { n: l.paridas, etiqueta: "parieron en fecha", color: "bg-emerald-600" },
    { n: l.pendientes, etiqueta: "pendientes", color: "bg-sky-400" },
    { n: l.yaPrenadas, etiqueta: "parieron antes de lo posible", color: "bg-violet-400" },
    { n: l.sinParto, etiqueta: "sin parto en fecha", color: "bg-gray-300" },
  ].filter((p) => p.n > 0);
  return (
    <Tarjeta className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-gray-900">
            {ORIGEN[l.tipo]} · {fmtFecha(l.fecha)}
          </p>
          <p className="text-sm text-gray-500">
            Partos entre el {fmtFecha(l.desde)} y el {fmtFecha(l.hasta)}
          </p>
        </div>
        <p className="shrink-0 text-right">
          <span className="block text-xl font-bold leading-tight tabular-nums">{l.total}</span>
          <span className="text-xs text-gray-500">{l.total === 1 ? "oveja" : "ovejas"}</span>
        </p>
      </div>
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {partes.map((p) => (
          <div key={p.etiqueta} className={p.color} style={{ width: `${(p.n / l.total) * 100}%` }} />
        ))}
      </div>
      <ul className="space-y-1 text-sm">
        {partes.map((p) => (
          <li key={p.etiqueta} className="flex items-center gap-2">
            <span className={cn("size-2.5 shrink-0 rounded-full", p.color)} aria-hidden />
            <span className="flex-1 text-gray-700">{p.etiqueta.charAt(0).toUpperCase() + p.etiqueta.slice(1)}</span>
            <span className="font-medium tabular-nums">{p.n}</span>
            <span className="w-11 text-right tabular-nums text-gray-500">{Math.round((p.n / l.total) * 100)}%</span>
          </li>
        ))}
      </ul>
      {l.yaPrenadas > 0 && <p className="text-xs text-gray-500">Las que parieron antes de lo posible ya estaban preñadas, o la fecha del tratamiento no es la real.</p>}
    </Tarjeta>
  );
}
