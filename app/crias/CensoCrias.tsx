"use client";
import { useMemo, useState } from "react";
import { Baby, DoorOpen, SlidersHorizontal, Tag } from "lucide-react";
import { Crotal, IconoSexo } from "@/components/Crotal";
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
import { etiquetaDestino, tonoDestino } from "@/lib/config";
import { coincideCrotal, normalizarCrotal } from "@/lib/crotal";
import { traerCrias, traerMadres } from "@/lib/datos";
import { mapaAdultas } from "@/lib/estadisticas";
import { edadTexto, fmtFecha } from "@/lib/fechas";
import { eur, nombrePropio } from "@/lib/formato";
import { useCarga, useEstadoSesion } from "@/lib/hooks";
import { db } from "@/lib/supabase/client";
import type { Cria, Madre } from "@/lib/tipos";

export type FiltroDestino = "TODAS" | "FINCA" | "Venta" | "Recria" | "Regalo" | "Baja" | "Salida";
type Sexo = "TODOS" | "HEMBRA" | "MACHO";
const POR_PAGINA = 100;

type Fila = Cria & { madre?: Madre; adulta?: Madre };

export function CensoCrias({ destinoInicial }: { destinoInicial?: FiltroDestino }) {
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const sb = db();
    const [crias, madres] = await Promise.all([traerCrias(sb), traerMadres(sb)]);
    const porId = new Map(madres.map((m) => [m.id, m]));
    const adultas = mapaAdultas(madres, crias);
    return crias
      .map<Fila>((c) => ({ ...c, madre: porId.get(c.id_madre_vinculada), adulta: adultas.get(c.id) }))
      .sort((a, b) => (b.fecha_nacimiento ?? "").localeCompare(a.fecha_nacimiento ?? "") || b.id - a.id);
  });

  const [busqueda, setBusqueda] = useEstadoSesion("crias.busqueda", "");
  const [destino, setDestino] = useEstadoSesion<FiltroDestino>("crias.destino", "TODAS", destinoInicial);
  const [sexo, setSexo] = useEstadoSesion<Sexo>("crias.sexo", "TODOS");
  const [fechas, setFechas] = useEstadoSesion("crias.fechas", { desde: "", hasta: "" });
  const [panel, setPanel] = useState(false);
  const [visibles, setVisibles] = useState(POR_PAGINA);

  const lista = useMemo(() => datos ?? [], [datos]);

  // Filtro por texto, sexo y fechas (sin destino) para poder contar por destino
  const base = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const qc = normalizarCrotal(busqueda);
    return lista.filter((c) => {
      if (sexo !== "TODOS" && c.sexo?.toUpperCase() !== sexo) return false;
      const f = c.fecha_nacimiento?.slice(0, 10) ?? "";
      if (fechas.desde && f < fechas.desde) return false;
      if (fechas.hasta && f > fechas.hasta) return false;
      if (!q) return true;
      return (
        (qc && (coincideCrotal(c.crotal_nacimiento, qc) || coincideCrotal(c.madre?.numero_crotal_adulto, qc) || coincideCrotal(c.adulta?.numero_crotal_adulto, qc))) ||
        (c.cliente_venta ?? "").toLowerCase().includes(q)
      );
    });
  }, [lista, busqueda, sexo, fechas]);

  const cuenta = (d: FiltroDestino) =>
    d === "TODAS" ? base.length : d === "FINCA" ? base.filter((c) => !c.destino).length : base.filter((c) => c.destino === d).length;

  const filtradas = useMemo(
    () => base.filter((c) => destino === "TODAS" || (destino === "FINCA" ? !c.destino : c.destino === destino)),
    [base, destino],
  );

  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />;

  return (
    <>
      <Encabezado
        titulo="Crías"
        subtitulo={cargando ? "Cargando…" : `${filtradas.length} de ${lista.length}`}
        acciones={
          <>
            <BotonEnlace href="/crias/salida" variante="fantasma" tam="sm" icono={<DoorOpen className="size-4" />}>
              Dar salida
            </BotonEnlace>
            <BotonEnlace href="/ventas/nueva" variante="fantasma" tam="sm" icono={<Tag className="size-4" />}>
              Vender
            </BotonEnlace>
          </>
        }
      />
      {cargando ? (
        <Esqueleto filas={8} />
      ) : (
        <Contenido className="space-y-3">
          <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Crotal, madre o cliente" />
          <Fichas
            etiqueta="Destino"
            valor={destino}
            onCambio={(v) => {
              setDestino(v);
              setVisibles(POR_PAGINA);
            }}
            opciones={(["TODAS", "FINCA", "Venta", "Recria", "Regalo", "Baja", "Salida"] as FiltroDestino[]).map((d) => ({
              valor: d,
              etiqueta: d === "TODAS" ? "Todas" : d === "FINCA" ? "En finca" : etiquetaDestino(d),
              cuenta: cuenta(d),
            }))}
          />
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <Segmentado
                etiqueta="Sexo"
                valor={sexo}
                onCambio={setSexo}
                opciones={[
                  { valor: "TODOS", etiqueta: "Todas" },
                  { valor: "HEMBRA", etiqueta: <><IconoSexo sexo="Hembra" /> Hembras</> },
                  { valor: "MACHO", etiqueta: <><IconoSexo sexo="Macho" /> Machos</> },
                ]}
              />
            </div>
            <Boton
              variante="secundario"
              className="relative h-12 shrink-0"
              onClick={() => setPanel(true)}
              aria-label="Filtrar por fechas"
              icono={<SlidersHorizontal className="size-4" />}
            >
              {(fechas.desde || fechas.hasta) && <span className="absolute -right-1 -top-1 size-3 rounded-full bg-emerald-700" />}
            </Boton>
          </div>

          {filtradas.length === 0 ? (
            <Vacio
              icono={<Baby className="size-10" />}
              titulo="No hay crías con estos filtros"
              accion={
                <Boton
                  variante="secundario"
                  onClick={() => {
                    setBusqueda("");
                    setDestino("TODAS");
                    setSexo("TODOS");
                    setFechas({ desde: "", hasta: "" });
                  }}
                >
                  Quitar filtros
                </Boton>
              }
            />
          ) : (
            <>
              <Lista>
                {filtradas.slice(0, visibles).map((c) => (
                  <FilaCria key={c.id} c={c} />
                ))}
              </Lista>
              {filtradas.length > visibles && (
                <Boton variante="secundario" className="w-full" onClick={() => setVisibles((v) => v + POR_PAGINA)}>
                  Ver más ({filtradas.length - visibles} restantes)
                </Boton>
              )}
            </>
          )}
        </Contenido>
      )}

      <Hoja abierta={panel} onCerrar={() => setPanel(false)} titulo="Fecha de nacimiento">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Desde" htmlFor="c-desde">
              <input id="c-desde" type="date" className={claseInput} value={fechas.desde} onChange={(e) => setFechas({ ...fechas, desde: e.target.value })} />
            </Campo>
            <Campo etiqueta="Hasta" htmlFor="c-hasta">
              <input id="c-hasta" type="date" className={claseInput} value={fechas.hasta} onChange={(e) => setFechas({ ...fechas, hasta: e.target.value })} />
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
    </>
  );
}

function FilaCria({ c }: { c: Fila }) {
  return (
    <FilaLista href={`/crias/${c.id}`}>
      <div className="flex items-center gap-3">
        <IconoSexo sexo={c.sexo} className="size-5 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <Crotal valor={c.crotal_nacimiento} />
            <span className="truncate text-sm text-gray-500">
              de {c.madre ? `…${c.madre.numero_crotal_adulto.slice(-5)}` : "?"}
            </span>
          </div>
          <p className="truncate text-sm text-gray-500">
            {fmtFecha(c.fecha_nacimiento)}
            {!c.destino && ` · ${edadTexto(c.fecha_nacimiento)}`}
            {c.destino === "Venta" && ` · ${nombrePropio(c.cliente_venta) || "Sin cliente"} · ${c.precio_venta != null ? eur(c.precio_venta) : "sin precio"}`}
            {c.destino === "Recria" && (c.adulta ? ` · adulta …${c.adulta.numero_crotal_adulto.slice(-5)}` : " · sin ficha de adulta")}
          </p>
        </div>
        <Insignia tono={tonoDestino(c.destino)}>{etiquetaDestino(c.destino)}</Insignia>
      </div>
    </FilaLista>
  );
}
