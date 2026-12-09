"use client";
import { useMemo, useState } from "react";
import { Plus, SlidersHorizontal } from "lucide-react";
import { Crotal } from "@/components/Crotal";
import { IconoOveja } from "@/components/iconos";
import { Hoja } from "@/components/interactivos";
import {
  Boton,
  BotonEnlace,
  Buscador,
  Campo,
  Contenido,
  Encabezado,
  ErrorCarga,
  Esqueleto,
  FilaLista,
  Fichas,
  Insignia,
  Lista,
  Segmentado,
  Vacio,
  claseInput,
} from "@/components/ui";
import { normalizarTipo, tonoTipoIncidencia } from "@/lib/config";
import { coincideCrotal, normalizarCrotal } from "@/lib/crotal";
import { traerCrias, traerIncidencias, traerMadres } from "@/lib/datos";
import { resumirMadres, type ResumenMadre } from "@/lib/estadisticas";
import { edadTexto, fmtFecha } from "@/lib/fechas";
import { useCarga, useEstadoSesion } from "@/lib/hooks";
import { db } from "@/lib/supabase/client";

type Estado = "Activa" | "Inactiva" | "TODAS";
type Orden = "crotal" | "partos" | "edad" | "parto";
type Filtros = { desde: string; hasta: string; partos: string; raza: string };
const FILTROS_VACIOS: Filtros = { desde: "", hasta: "", partos: "", raza: "" };

export default function CensoMadres() {
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const sb = db();
    const [madres, crias, incidencias] = await Promise.all([
      traerMadres(sb),
      traerCrias(sb, "id, id_madre_vinculada, fecha_nacimiento, destino, precio_venta, sexo, crotal_nacimiento"),
      traerIncidencias(sb, "id, id_madre_vinculada, tipo_incidencia, fecha_incidencia, comentarios"),
    ]);
    return resumirMadres(madres, crias, incidencias);
  });

  const [busqueda, setBusqueda] = useEstadoSesion("madres.busqueda", "");
  const [estado, setEstado] = useEstadoSesion<Estado>("madres.estado", "Activa");
  const [orden, setOrden] = useEstadoSesion<Orden>("madres.orden", "crotal");
  const [filtros, setFiltros] = useEstadoSesion<Filtros>("madres.filtros", FILTROS_VACIOS);
  const [panel, setPanel] = useState(false);

  const lista = useMemo(() => datos ?? [], [datos]);
  const razas = useMemo(
    () => [...new Set(lista.map((r) => (r.madre.raza ?? "").trim().toUpperCase()).filter(Boolean))].sort(),
    [lista],
  );

  const cuentas = useMemo(
    () => ({
      Activa: lista.filter((r) => r.madre.estado === "Activa").length,
      Inactiva: lista.filter((r) => r.madre.estado !== "Activa").length,
      TODAS: lista.length,
    }),
    [lista],
  );

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const qCrotal = normalizarCrotal(busqueda);
    const res = lista.filter((r) => {
      const m = r.madre;
      if (estado === "Activa" && m.estado !== "Activa") return false;
      if (estado === "Inactiva" && m.estado === "Activa") return false;
      if (q) {
        const porCrotal = qCrotal && coincideCrotal(m.numero_crotal_adulto, qCrotal);
        const porTexto =
          (m.raza ?? "").toLowerCase().includes(q) ||
          r.incidencias.some((i) => normalizarTipo(i.tipo_incidencia).toLowerCase().includes(q));
        if (!porCrotal && !porTexto) return false;
      }
      const fn = m.fecha_nacimiento?.slice(0, 10) ?? "";
      if (filtros.desde && (!fn || fn < filtros.desde)) return false;
      if (filtros.hasta && (!fn || fn > filtros.hasta)) return false;
      if (filtros.partos) {
        const n = Number(filtros.partos);
        if (n >= 3 ? r.partos < 3 : r.partos !== n) return false;
      }
      if (filtros.raza && (m.raza ?? "").trim().toUpperCase() !== filtros.raza) return false;
      return true;
    });
    const ordenar: Record<Orden, (a: ResumenMadre, b: ResumenMadre) => number> = {
      crotal: (a, b) => normalizarCrotal(a.madre.numero_crotal_adulto).localeCompare(normalizarCrotal(b.madre.numero_crotal_adulto)),
      partos: (a, b) => b.partos - a.partos || b.crias.length - a.crias.length,
      edad: (a, b) => (a.madre.fecha_nacimiento ?? "9").localeCompare(b.madre.fecha_nacimiento ?? "9"),
      parto: (a, b) => (b.ultimoParto ?? "").localeCompare(a.ultimoParto ?? ""),
    };
    return res.sort(ordenar[orden]);
  }, [lista, busqueda, estado, filtros, orden]);

  const numFiltros = Object.values(filtros).filter(Boolean).length;

  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />;

  return (
    <>
      <Encabezado
        titulo="Madres"
        subtitulo={cargando ? "Cargando…" : `${filtradas.length} de ${lista.length}`}
        acciones={<BotonEnlace href="/madres/nueva" variante="fantasma" tam="sm" icono={<Plus className="size-4" />}>Nueva</BotonEnlace>}
      />
      {cargando ? (
        <Esqueleto filas={8} />
      ) : (
        <Contenido className="space-y-3">
          <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Crotal, raza o incidencia" />
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <Segmentado
                etiqueta="Estado"
                valor={estado}
                onCambio={setEstado}
                opciones={[
                  { valor: "Activa", etiqueta: `Activas ${cuentas.Activa}` },
                  { valor: "Inactiva", etiqueta: `Bajas ${cuentas.Inactiva}` },
                  { valor: "TODAS", etiqueta: "Todas" },
                ]}
              />
            </div>
            <Boton
              variante="secundario"
              className="relative h-12 shrink-0"
              onClick={() => setPanel(true)}
              aria-label="Más filtros"
              icono={<SlidersHorizontal className="size-4" />}
            >
              {numFiltros > 0 && (
                <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-emerald-700 text-[11px] text-white">
                  {numFiltros}
                </span>
              )}
            </Boton>
          </div>
          <Fichas
            etiqueta="Ordenar por"
            valor={orden}
            onCambio={setOrden}
            opciones={[
              { valor: "crotal", etiqueta: "Crotal" },
              { valor: "parto", etiqueta: "Último parto" },
              { valor: "partos", etiqueta: "Más partos" },
              { valor: "edad", etiqueta: "Más viejas" },
            ]}
          />

          {filtradas.length === 0 ? (
            <Vacio
              icono={<IconoOveja className="size-10" />}
              titulo="No hay madres con estos filtros"
              accion={
                <Boton
                  variante="secundario"
                  onClick={() => {
                    setBusqueda("");
                    setFiltros(FILTROS_VACIOS);
                    setEstado("TODAS");
                  }}
                >
                  Quitar filtros
                </Boton>
              }
            />
          ) : (
            <Lista>
              {filtradas.map((r) => (
                <FilaMadre key={r.madre.id} r={r} />
              ))}
            </Lista>
          )}
        </Contenido>
      )}

      <Hoja abierta={panel} onCerrar={() => setPanel(false)} titulo="Filtros">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Nacidas desde" htmlFor="f-desde">
              <input id="f-desde" type="date" className={claseInput} value={filtros.desde} onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })} />
            </Campo>
            <Campo etiqueta="Nacidas hasta" htmlFor="f-hasta">
              <input id="f-hasta" type="date" className={claseInput} value={filtros.hasta} onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })} />
            </Campo>
          </div>
          <Campo etiqueta="Número de partos">
            <Segmentado
              valor={filtros.partos || "x"}
              onCambio={(v) => setFiltros({ ...filtros, partos: v === "x" ? "" : v })}
              opciones={[
                { valor: "x", etiqueta: "Todos" },
                { valor: "0", etiqueta: "0" },
                { valor: "1", etiqueta: "1" },
                { valor: "2", etiqueta: "2" },
                { valor: "3", etiqueta: "3+" },
              ]}
            />
          </Campo>
          <Campo etiqueta="Raza" htmlFor="f-raza">
            <select id="f-raza" className={claseInput} value={filtros.raza} onChange={(e) => setFiltros({ ...filtros, raza: e.target.value })}>
              <option value="">Todas</option>
              {razas.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </Campo>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <Boton variante="secundario" onClick={() => setFiltros(FILTROS_VACIOS)}>
              Limpiar
            </Boton>
            <Boton onClick={() => setPanel(false)}>Ver {filtradas.length}</Boton>
          </div>
        </div>
      </Hoja>
    </>
  );
}

function FilaMadre({ r }: { r: ResumenMadre }) {
  const m = r.madre;
  const inc = r.ultimaIncidencia;
  return (
    <FilaLista href={`/madres/${m.id}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Crotal valor={m.numero_crotal_adulto} />
          <p className="mt-0.5 text-sm text-gray-500">
            {edadTexto(m.fecha_nacimiento)}
            {m.raza && ` · ${m.raza}`}
            {r.ultimoParto && ` · último parto ${fmtFecha(r.ultimoParto)}`}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-lg font-semibold tabular-nums leading-tight text-gray-900">{r.partos}</p>
          <p className="text-xs text-gray-500">{r.partos === 1 ? "parto" : "partos"}</p>
        </div>
      </div>
      {(m.estado !== "Activa" || inc) && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {m.estado !== "Activa" && <Insignia tono="gris">Baja</Insignia>}
          {inc && (
            <Insignia tono={tonoTipoIncidencia(inc.tipo_incidencia)}>
              {normalizarTipo(inc.tipo_incidencia)} · {fmtFecha(inc.fecha_incidencia)}
            </Insignia>
          )}
        </div>
      )}
    </FilaLista>
  );
}
