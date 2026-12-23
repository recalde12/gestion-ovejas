"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pill, Plus, SlidersHorizontal, Syringe, Trash2 } from "lucide-react";
import { Crotal } from "@/components/Crotal";
import { BotonConfirmar, Hoja, useAvisos } from "@/components/interactivos";
import {
  Boton,
  BotonEnlace,
  Buscador,
  Campo,
  Contenido,
  Encabezado,
  ErrorCarga,
  Esqueleto,
  Fichas,
  Insignia,
  Seccion,
  Tarjeta,
  Vacio,
  claseInput,
} from "@/components/ui";
import { TIPOS_INCIDENCIA, normalizarTipo, tonoTipoIncidencia } from "@/lib/config";
import { coincideCrotal, normalizarCrotal } from "@/lib/crotal";
import { mensajeError, traerIncidencias, traerMadres } from "@/lib/datos";
import { agrupar } from "@/lib/estadisticas";
import { fmtFecha, hoyISO, mesAnio, validarFecha } from "@/lib/fechas";
import { useCarga, useEstadoSesion } from "@/lib/hooks";
import { db } from "@/lib/supabase/client";
import type { Incidencia, Madre } from "@/lib/tipos";

type Fila = Incidencia & { madre?: Madre };
const POR_PAGINA = 100;

export function HistorialIncidencias({ busquedaInicial, editarInicial }: { busquedaInicial?: string; editarInicial?: number }) {
  const avisar = useAvisos();
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const sb = db();
    const [incidencias, madres] = await Promise.all([traerIncidencias(sb), traerMadres(sb, "id, numero_crotal_adulto, estado")]);
    const porId = new Map(madres.map((m) => [m.id, m]));
    return incidencias
      .map<Fila>((i) => ({ ...i, madre: i.id_madre_vinculada ? porId.get(i.id_madre_vinculada) : undefined }))
      .sort((a, b) => (b.fecha_incidencia ?? "").localeCompare(a.fecha_incidencia ?? "") || b.id - a.id);
  });

  const [busqueda, setBusqueda] = useEstadoSesion("inc.busqueda", "", busquedaInicial);
  const [tipo, setTipo] = useEstadoSesion("inc.tipo", "TODAS");
  const [fechas, setFechas] = useEstadoSesion("inc.fechas", { desde: "", hasta: "" });
  const [panel, setPanel] = useState(false);
  const [editando, setEditando] = useState<Fila | null>(null);
  const [visibles, setVisibles] = useState(POR_PAGINA);

  const lista = useMemo(() => datos ?? [], [datos]);

  // Abrir directamente una incidencia (enlace desde "Revisar datos")
  const abierta = useRef(false);
  useEffect(() => {
    if (abierta.current || !editarInicial || lista.length === 0) return;
    abierta.current = true;
    const i = lista.find((x) => x.id === editarInicial);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (i) setEditando(i);
  }, [editarInicial, lista]);

  const base = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const qc = normalizarCrotal(busqueda);
    return lista.filter((i) => {
      const f = i.fecha_incidencia?.slice(0, 10) ?? "";
      if (fechas.desde && (!f || f < fechas.desde)) return false;
      if (fechas.hasta && (!f || f > fechas.hasta)) return false;
      if (!q) return true;
      return (qc && coincideCrotal(i.madre?.numero_crotal_adulto ?? i.crotal_madre, qc)) || (i.comentarios ?? "").toLowerCase().includes(q);
    });
  }, [lista, busqueda, fechas]);

  const tipos = useMemo(() => {
    const cuenta = new Map<string, number>();
    for (const i of base) cuenta.set(normalizarTipo(i.tipo_incidencia), (cuenta.get(normalizarTipo(i.tipo_incidencia)) ?? 0) + 1);
    return [...cuenta].sort((a, b) => b[1] - a[1]);
  }, [base]);

  const filtradas = useMemo(() => base.filter((i) => tipo === "TODAS" || normalizarTipo(i.tipo_incidencia) === tipo), [base, tipo]);
  const grupos = useMemo(() => [...agrupar(filtradas.slice(0, visibles), (i) => i.fecha_incidencia?.slice(0, 7) ?? "")], [filtradas, visibles]);

  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />;

  return (
    <>
      <Encabezado
        titulo="Sanidad"
        subtitulo={cargando ? "Cargando…" : `${filtradas.length} registros`}
        acciones={
          <>
            <BotonEnlace href="/tratamientos" variante="fantasma" tam="sm" icono={<Pill className="size-4" />}>
              Tratamientos
            </BotonEnlace>
            <BotonEnlace href="/incidencias/nueva" variante="fantasma" tam="sm" icono={<Plus className="size-4" />}>
              Nueva
            </BotonEnlace>
          </>
        }
      />
      {cargando ? (
        <Esqueleto filas={8} />
      ) : (
        <Contenido className="space-y-3">
          <div className="flex gap-2">
            <div className="min-w-0 flex-1">
              <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Crotal u observaciones" />
            </div>
            <Boton variante="secundario" className="relative h-12 shrink-0" onClick={() => setPanel(true)} aria-label="Filtrar por fechas" icono={<SlidersHorizontal className="size-4" />}>
              {(fechas.desde || fechas.hasta) && <span className="absolute -right-1 -top-1 size-3 rounded-full bg-emerald-700" />}
            </Boton>
          </div>
          <Fichas
            etiqueta="Tipo"
            valor={tipo}
            onCambio={(v) => {
              setTipo(v);
              setVisibles(POR_PAGINA);
            }}
            opciones={[{ valor: "TODAS", etiqueta: "Todas", cuenta: base.length }, ...tipos.map(([t, n]) => ({ valor: t, etiqueta: t.charAt(0) + t.slice(1).toLowerCase(), cuenta: n }))]}
          />

          {filtradas.length === 0 ? (
            <Vacio icono={<Syringe className="size-10" />} titulo="No hay incidencias con estos filtros" accion={<BotonEnlace href="/incidencias/nueva">Registrar incidencia</BotonEnlace>} />
          ) : (
            <>
              {grupos.map(([mes, filas]) => (
                <Seccion key={mes || "sin"} titulo={<span className="capitalize">{mes ? mesAnio(mes) : "Sin fecha"}</span>}>
                  <Tarjeta className="divide-y divide-gray-100 overflow-hidden">
                    {filas.map((i) => (
                      <button key={i.id} type="button" onClick={() => setEditando(i)} className="block w-full px-4 py-3 text-left hover:bg-gray-50 active:bg-gray-100">
                        <div className="flex items-center gap-2">
                          <Crotal valor={i.madre?.numero_crotal_adulto ?? i.crotal_madre} tam="sm" className="flex-1" />
                          <Insignia tono={tonoTipoIncidencia(i.tipo_incidencia)}>{normalizarTipo(i.tipo_incidencia)}</Insignia>
                        </div>
                        <p className="mt-0.5 text-sm text-gray-500">
                          {fmtFecha(i.fecha_incidencia)}
                          {i.comentarios && <span className="text-gray-700"> · {i.comentarios}</span>}
                        </p>
                      </button>
                    ))}
                  </Tarjeta>
                </Seccion>
              ))}
              {filtradas.length > visibles && (
                <Boton variante="secundario" className="w-full" onClick={() => setVisibles((v) => v + POR_PAGINA)}>
                  Ver más ({filtradas.length - visibles} restantes)
                </Boton>
              )}
            </>
          )}
        </Contenido>
      )}

      <Hoja abierta={panel} onCerrar={() => setPanel(false)} titulo="Fechas">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Desde" htmlFor="i-desde">
              <input id="i-desde" type="date" className={claseInput} value={fechas.desde} onChange={(e) => setFechas({ ...fechas, desde: e.target.value })} />
            </Campo>
            <Campo etiqueta="Hasta" htmlFor="i-hasta">
              <input id="i-hasta" type="date" className={claseInput} value={fechas.hasta} onChange={(e) => setFechas({ ...fechas, hasta: e.target.value })} />
            </Campo>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Boton variante="secundario" onClick={() => setFechas({ desde: "", hasta: "" })}>
              Limpiar
            </Boton>
            <Boton onClick={() => setPanel(false)}>Ver {filtradas.length}</Boton>
          </div>
        </div>
      </Hoja>

      <Hoja abierta={!!editando} onCerrar={() => setEditando(null)} titulo="Editar incidencia">
        {editando && (
          <FormEditarIncidencia
            key={editando.id}
            inc={editando}
            tipos={tipos.map(([t]) => t)}
            onHecho={(msg) => {
              setEditando(null);
              avisar(msg);
              recargar();
            }}
          />
        )}
      </Hoja>
    </>
  );
}

function FormEditarIncidencia({ inc, tipos, onHecho }: { inc: Fila; tipos: string[]; onHecho: (msg: string) => void }) {
  const avisar = useAvisos();
  const [tipo, setTipo] = useState(normalizarTipo(inc.tipo_incidencia));
  const [fecha, setFecha] = useState(inc.fecha_incidencia?.slice(0, 10) ?? "");
  const [comentarios, setComentarios] = useState(inc.comentarios ?? "");
  const [errorFecha, setErrorFecha] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const sugerencias = [...new Set([...TIPOS_INCIDENCIA, ...tipos])];

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validarFecha(fecha);
    setErrorFecha(err);
    if (err || !tipo.trim()) return;
    setGuardando(true);
    const { error } = await db()
      .from("incidencias")
      .update({ tipo_incidencia: normalizarTipo(tipo), fecha_incidencia: fecha, comentarios: comentarios.trim() || null })
      .eq("id", inc.id);
    setGuardando(false);
    if (error) return avisar(mensajeError(error), "error");
    onHecho("Incidencia actualizada");
  };

  const borrar = async () => {
    const { error } = await db().from("incidencias").delete().eq("id", inc.id);
    if (error) return avisar(mensajeError(error), "error");
    onHecho("Incidencia eliminada");
  };

  return (
    <form onSubmit={guardar} className="space-y-4">
      {inc.madre && (
        <Link href={`/madres/${inc.madre.id}`} className="flex items-center justify-between rounded-xl bg-gray-50 px-3.5 py-3 hover:bg-gray-100">
          <Crotal valor={inc.madre.numero_crotal_adulto} tam="sm" />
          <span className="text-sm font-medium text-emerald-700">Ver ficha</span>
        </Link>
      )}
      <Campo etiqueta="Tipo" htmlFor="ei-tipo">
        <input id="ei-tipo" className={claseInput} list="tipos-inc" value={tipo} onChange={(e) => setTipo(e.target.value)} autoCapitalize="characters" />
        <datalist id="tipos-inc">
          {sugerencias.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      </Campo>
      <Campo etiqueta="Fecha" htmlFor="ei-fecha" error={errorFecha}>
        <input id="ei-fecha" type="date" className={claseInput} value={fecha} max={hoyISO()} onChange={(e) => setFecha(e.target.value)} aria-invalid={!!errorFecha} />
      </Campo>
      <Campo etiqueta="Observaciones" htmlFor="ei-com">
        <textarea id="ei-com" rows={3} className={claseInput} value={comentarios} onChange={(e) => setComentarios(e.target.value)} />
      </Campo>
      <Boton type="submit" tam="lg" className="w-full" cargando={guardando}>
        Guardar cambios
      </Boton>
      <BotonConfirmar onConfirmar={borrar} icono={<Trash2 className="size-4" />} className="w-full">
        Eliminar incidencia
      </BotonConfirmar>
      <p className="text-xs text-gray-500">Si era una baja, eliminarla no reactiva a la madre: cámbiale el estado desde su ficha.</p>
    </form>
  );
}
