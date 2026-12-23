"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Baby, CalendarDays, ChevronRight, Pencil, Syringe, Trash2 } from "lucide-react";
import { Crotal, IconoSexo } from "@/components/Crotal";
import { AvisoSupresion } from "@/components/Supresion";
import { BotonConfirmar, Hoja, useAvisos } from "@/components/interactivos";
import {
  Aviso,
  Boton,
  BotonEnlace,
  Campo,
  Contenido,
  Detalle,
  Encabezado,
  ErrorCarga,
  Esqueleto,
  Insignia,
  Lista,
  Seccion,
  Segmentado,
  Tarjeta,
  claseInput,
} from "@/components/ui";
import { etiquetaDestino, normalizarTipo, tonoDestino, tonoTipoIncidencia } from "@/lib/config";
import { normalizarCrotal } from "@/lib/crotal";
import { mensajeError, traerMadres } from "@/lib/datos";
import { agrupar, alertasMadre, mapaAdultas, resumirMadre } from "@/lib/estadisticas";
import { edadTexto, fmtFecha, hoyISO, validarFecha } from "@/lib/fechas";
import { eur } from "@/lib/formato";
import { useCarga } from "@/lib/hooks";
import { preverParto } from "@/lib/reproduccion";
import { db } from "@/lib/supabase/client";
import { supresionEn, traerTratamientos, tratamientosDeMadre } from "@/lib/tratamientos";
import type { Cria, Incidencia, Madre } from "@/lib/tipos";

export function FichaMadre({ id }: { id: number }) {
  const router = useRouter();
  const avisar = useAvisos();
  const [editando, setEditando] = useState(false);
  const [borrando, setBorrando] = useState(false);

  const { datos, error, cargando, recargar } = useCarga(async () => {
    const sb = db();
    const [madreRes, criasRes, incRes, todas, tratamientos] = await Promise.all([
      sb.from("madres").select("*").eq("id", id).maybeSingle(),
      sb.from("crias").select("*").eq("id_madre_vinculada", id).order("fecha_nacimiento", { ascending: false }).order("id"),
      sb.from("incidencias").select("*").eq("id_madre_vinculada", id).order("fecha_incidencia", { ascending: false }),
      traerMadres(sb),
      traerTratamientos(sb),
    ]);
    if (madreRes.error) throw madreRes.error;
    if (criasRes.error) throw criasRes.error;
    if (incRes.error) throw incRes.error;
    return { madre: madreRes.data as Madre | null, crias: (criasRes.data ?? []) as Cria[], incidencias: (incRes.data ?? []) as Incidencia[], todas, tratamientos };
  }, [id]);

  const vista = useMemo(() => {
    if (!datos?.madre) return null;
    const { madre, crias, incidencias, todas } = datos;
    const resumen = resumirMadre(madre, crias, incidencias);
    const adultas = mapaAdultas(todas, crias);
    const idsCrias = new Set(crias.map((c) => c.id));
    const hijas = todas.filter(
      (m) => m.id !== madre.id && ((m.cria_origen_id != null && idsCrias.has(m.cria_origen_id)) || m.madre_id === madre.numero_crotal_adulto),
    );
    const madreBio = madre.madre_id ? todas.find((m) => m.numero_crotal_adulto === madre.madre_id) : undefined;
    const partos = [...agrupar(crias, (c) => c.fecha_nacimiento?.slice(0, 10) ?? "")].sort((a, b) => b[0].localeCompare(a[0]));
    return { madre, resumen, adultas, hijas, madreBio, partos, alertas: alertasMadre(resumen), prevision: madre.estado === "Activa" ? preverParto(madre, crias, incidencias) : null, todas, tratamientos: tratamientosDeMadre(madre, datos.tratamientos).sort((a, b) => b.fecha_inicio.localeCompare(a.fecha_inicio)) };
  }, [datos]);

  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />;
  if (cargando) return <><Encabezado titulo="Madre" atras="/madres" /><Esqueleto filas={4} /></>;
  if (!vista)
    return (
      <>
        <Encabezado titulo="Madre" atras="/madres" />
        <Contenido>
          <Aviso tono="rojo" titulo="No se encuentra esta madre">Puede que se haya borrado.</Aviso>
        </Contenido>
      </>
    );

  const { madre, resumen: r, adultas, hijas, madreBio, partos, alertas, prevision, tratamientos } = vista;
  const supresion = supresionEn(tratamientos);
  const activa = madre.estado === "Activa";
  const sePuedeBorrar = r.crias.length === 0 && r.incidencias.length === 0 && hijas.length === 0 && tratamientos.length === 0;

  const borrar = async () => {
    setBorrando(true);
    const { error } = await db().from("madres").delete().eq("id", madre.id);
    setBorrando(false);
    if (error) return avisar(mensajeError(error), "error");
    avisar(`Ficha ${madre.numero_crotal_adulto} eliminada`);
    router.push("/madres");
  };

  return (
    <>
      <Encabezado
        titulo={madre.numero_crotal_adulto}
        subtitulo="Ficha de madre"
        atras="/madres"
        acciones={
          <Boton variante="fantasma" tam="sm" icono={<Pencil className="size-4" />} onClick={() => setEditando(true)}>
            Editar
          </Boton>
        }
      />
      <Contenido>
        <Tarjeta className="p-4">
          <div className="flex items-start justify-between gap-3">
            <Crotal valor={madre.numero_crotal_adulto} tam="lg" />
            <Insignia tono={activa ? "verde" : "gris"}>{activa ? "Activa" : "Baja"}</Insignia>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
            <Detalle etiqueta="Edad">
              {edadTexto(madre.fecha_nacimiento)} <span className="text-gray-500">({fmtFecha(madre.fecha_nacimiento)})</span>
            </Detalle>
            <Detalle etiqueta="Raza">{madre.raza || "Sin indicar"}</Detalle>
            <Detalle etiqueta="Alta en el rebaño">{madre.fecha_alta ? fmtFecha(madre.fecha_alta) : "—"}</Detalle>
            <Detalle etiqueta="Madre">
              {madreBio ? (
                <Link href={`/madres/${madreBio.id}`} className="text-emerald-700 underline-offset-2 hover:underline">
                  …{madreBio.numero_crotal_adulto.slice(-5)}
                </Link>
              ) : (
                madre.madre_id || "Comprada / fundadora"
              )}
            </Detalle>
          </div>
          {madre.cria_origen_id && (
            <Link href={`/crias/${madre.cria_origen_id}`} className="mt-3 inline-block text-sm text-emerald-700 hover:underline">
              Ver su ficha de cría →
            </Link>
          )}
          {alertas.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {alertas.map((a) => (
                <Insignia key={a.texto} tono={a.tono}>
                  {a.texto}
                </Insignia>
              ))}
            </div>
          )}
        </Tarjeta>

        {supresion && <AvisoSupresion s={supresion} />}

        {prevision && (
          <Aviso
            tono={prevision.estado === "pasada" ? "gris" : "verde"}
            icono={<CalendarDays className="size-5" />}
            titulo={prevision.estado === "pasada" ? "Se pasó la fecha sin parto registrado" : `Parto previsto hacia el ${fmtFecha(prevision.probable)}`}
          >
            {prevision.estado === "pasada" ? `Se esperaba hacia el ${fmtFecha(prevision.probable)}` : `Entre el ${fmtFecha(prevision.desde)} y el ${fmtFecha(prevision.hasta)}`}
            {` · ${normalizarTipo(prevision.origen).toLowerCase()} del ${fmtFecha(prevision.fechaEvento)}`}
            {prevision.confirmada && " · preñez confirmada"}
          </Aviso>
        )}

        <div className="grid grid-cols-3 gap-2 text-center">
          <Cifra valor={r.partos} etiqueta={r.partos === 1 ? "parto" : "partos"} />
          <Cifra valor={r.crias.length} etiqueta={r.crias.length === 1 ? "cría" : "crías"} />
          <Cifra valor={eur(r.totalGenerado, 0)} etiqueta="generado" />
        </div>
        {r.crias.length > 0 && (
          <p className="-mt-2 px-1 text-center text-xs text-gray-500">
            {r.vendidas} vendidas · {r.recrias} a recría · {r.bajas} bajas · {r.enFinca} en finca
            {r.otras > 0 && ` · ${r.otras} otras salidas`}
            {r.supervivencia !== null && ` · ${r.supervivencia}% supervivencia`}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          {activa ? (
            <BotonEnlace href={`/partos/nuevo?madre=${madre.id}`} icono={<Baby className="size-4" />}>
              Registrar parto
            </BotonEnlace>
          ) : (
            <span />
          )}
          <BotonEnlace href={`/incidencias/nueva?madre=${madre.id}`} variante="secundario" icono={<Syringe className="size-4" />}>
            Incidencia
          </BotonEnlace>
        </div>

        <Seccion titulo={`Partos (${r.partos})`}>
          {partos.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-gray-300 bg-white px-4 py-6 text-center text-sm text-gray-500">Sin partos registrados</p>
          ) : (
            <div className="space-y-2">
              {partos.map(([fecha, criasParto]) => (
                <Tarjeta key={fecha} className="overflow-hidden">
                  <p className="border-b border-gray-100 bg-gray-50 px-4 py-2 text-sm font-medium text-gray-700">
                    {fmtFecha(fecha)} · {criasParto.length === 1 ? "simple" : criasParto.length === 2 ? "doble" : `${criasParto.length} crías`}
                  </p>
                  <ul className="divide-y divide-gray-100">
                    {criasParto.map((c) => {
                      const adulta = adultas.get(c.id);
                      return (
                        <li key={c.id}>
                          <Link href={`/crias/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50">
                            <IconoSexo sexo={c.sexo} />
                            <Crotal valor={c.crotal_nacimiento} tam="sm" className="flex-1" />
                            {c.destino === "Venta" && c.precio_venta != null && <span className="text-sm text-gray-500">{eur(c.precio_venta)}</span>}
                            {adulta && <span className="text-sm text-violet-700">→ …{adulta.numero_crotal_adulto.slice(-5)}</span>}
                            <Insignia tono={tonoDestino(c.destino)}>{etiquetaDestino(c.destino)}</Insignia>
                            <ChevronRight className="size-4 text-gray-300" />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </Tarjeta>
              ))}
            </div>
          )}
        </Seccion>

        {hijas.length > 0 && (
          <Seccion titulo={`Hijas en el rebaño (${hijas.length})`}>
            <Lista>
              {hijas.map((h) => (
                <Link key={h.id} href={`/madres/${h.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50">
                  <Crotal valor={h.numero_crotal_adulto} tam="sm" className="flex-1" />
                  <span className="text-sm text-gray-500">{edadTexto(h.fecha_nacimiento)}</span>
                  <Insignia tono={h.estado === "Activa" ? "verde" : "gris"}>{h.estado === "Activa" ? "Activa" : "Baja"}</Insignia>
                  <ChevronRight className="size-4 text-gray-300" />
                </Link>
              ))}
            </Lista>
          </Seccion>
        )}

        <Seccion
          titulo={`Incidencias (${r.incidencias.length})`}
          accion={
            r.incidencias.length > 0 && (
              <Link href={`/incidencias?madre=${encodeURIComponent(madre.numero_crotal_adulto)}`} className="text-sm font-medium text-emerald-700 hover:underline">
                Editar
              </Link>
            )
          }
        >
          {r.incidencias.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-gray-300 bg-white px-4 py-6 text-center text-sm text-gray-500">Sin incidencias</p>
          ) : (
            <Lista>
              {r.incidencias.map((i) => (
                <div key={i.id} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <Insignia tono={tonoTipoIncidencia(i.tipo_incidencia)}>{normalizarTipo(i.tipo_incidencia)}</Insignia>
                    <span className="text-sm text-gray-500">{fmtFecha(i.fecha_incidencia)}</span>
                  </div>
                  {i.comentarios && <p className="mt-1.5 text-sm text-gray-700">{i.comentarios}</p>}
                </div>
              ))}
            </Lista>
          )}
        </Seccion>

        <Seccion
          titulo={`Tratamientos (${tratamientos.length})`}
          accion={
            <Link href={`/tratamientos/nuevo?madre=${madre.id}`} className="text-sm font-medium text-emerald-700 hover:underline">
              Añadir
            </Link>
          }
        >
          {tratamientos.length > 0 && (
            <Lista>
              {tratamientos.map((t) => (
                <Link key={t.id} href="/tratamientos" className="block px-4 py-3 hover:bg-gray-50">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-medium text-gray-900">{t.medicamento}</span>
                    <span className="text-sm text-gray-500">{fmtFecha(t.fecha_inicio)}</span>
                  </span>
                  <span className="block text-sm text-gray-500">
                    {[t.motivo, t.dosis, `carne ${t.supresion_carne} d · leche ${t.supresion_leche} d`].filter(Boolean).join(" · ")}
                  </span>
                </Link>
              ))}
            </Lista>
          )}
        </Seccion>

        {sePuedeBorrar && (
          <div className="pt-2">
            <BotonConfirmar onConfirmar={borrar} cargando={borrando} icono={<Trash2 className="size-4" />} className="w-full">
              Eliminar ficha (no tiene crías ni incidencias)
            </BotonConfirmar>
          </div>
        )}
      </Contenido>

      <Hoja abierta={editando} onCerrar={() => setEditando(false)} titulo="Editar madre">
        <FormEditarMadre
          madre={madre}
          todas={vista.todas}
          onGuardado={() => {
            setEditando(false);
            avisar("Cambios guardados");
            recargar();
          }}
        />
      </Hoja>
    </>
  );
}

function Cifra({ valor, etiqueta }: { valor: React.ReactNode; etiqueta: string }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white px-2 py-3">
      <p className="text-xl font-bold tabular-nums text-gray-900">{valor}</p>
      <p className="text-xs text-gray-500">{etiqueta}</p>
    </div>
  );
}

function FormEditarMadre({ madre, todas, onGuardado }: { madre: Madre; todas: Madre[]; onGuardado: () => void }) {
  const avisar = useAvisos();
  const [crotal, setCrotal] = useState(madre.numero_crotal_adulto);
  const [raza, setRaza] = useState(madre.raza ?? "");
  const [fechaNac, setFechaNac] = useState(madre.fecha_nacimiento?.slice(0, 10) ?? "");
  const [fechaAlta, setFechaAlta] = useState(madre.fecha_alta?.slice(0, 10) ?? "");
  const [estado, setEstado] = useState<"Activa" | "Inactiva">(madre.estado === "Activa" ? "Activa" : "Inactiva");
  const [errores, setErrores] = useState<Record<string, string | null>>({});
  const [guardando, setGuardando] = useState(false);
  const razas = [...new Set(todas.map((m) => (m.raza ?? "").trim().toUpperCase()).filter(Boolean))].sort();

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const nuevo = normalizarCrotal(crotal);
    const err = {
      crotal: !nuevo
        ? "Pon el crotal"
        : todas.some((m) => m.id !== madre.id && normalizarCrotal(m.numero_crotal_adulto) === nuevo)
          ? "Ya hay otra madre con ese crotal"
          : null,
      fechaNac: validarFecha(fechaNac),
      fechaAlta: validarFecha(fechaAlta, { obligatoria: false }),
    };
    setErrores(err);
    if (Object.values(err).some(Boolean)) return;

    setGuardando(true);
    const sb = db();
    const { error } = await sb
      .from("madres")
      .update({ numero_crotal_adulto: nuevo, raza: raza.trim().toUpperCase() || null, fecha_nacimiento: fechaNac, fecha_alta: fechaAlta || null, estado })
      .eq("id", madre.id);
    if (error) {
      setGuardando(false);
      return avisar(mensajeError(error), "error");
    }
    // Mantener al día las referencias de texto al crotal antiguo
    if (nuevo !== madre.numero_crotal_adulto) {
      await Promise.all([
        sb.from("madres").update({ madre_id: nuevo }).eq("madre_id", madre.numero_crotal_adulto),
        sb.from("crias").update({ crotal_madre: nuevo }).eq("id_madre_vinculada", madre.id),
        sb.from("incidencias").update({ crotal_madre: nuevo }).eq("id_madre_vinculada", madre.id),
      ]);
    }
    setGuardando(false);
    onGuardado();
  };

  return (
    <form onSubmit={guardar} className="space-y-4">
      <Campo etiqueta="Crotal" htmlFor="e-crotal" error={errores.crotal} ayuda={crotal && normalizarCrotal(crotal) !== crotal ? `Se guardará como ${normalizarCrotal(crotal)}` : undefined}>
        <input id="e-crotal" className={claseInput} value={crotal} onChange={(e) => setCrotal(e.target.value)} autoCapitalize="characters" aria-invalid={!!errores.crotal} />
      </Campo>
      <Campo etiqueta="Raza" htmlFor="e-raza">
        <input id="e-raza" className={claseInput} list="razas" value={raza} onChange={(e) => setRaza(e.target.value)} autoCapitalize="characters" />
        <datalist id="razas">
          {razas.map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Nacimiento" htmlFor="e-nac" error={errores.fechaNac}>
          <input id="e-nac" type="date" className={claseInput} value={fechaNac} max={hoyISO()} onChange={(e) => setFechaNac(e.target.value)} aria-invalid={!!errores.fechaNac} />
        </Campo>
        <Campo etiqueta="Alta" htmlFor="e-alta" error={errores.fechaAlta}>
          <input id="e-alta" type="date" className={claseInput} value={fechaAlta} onChange={(e) => setFechaAlta(e.target.value)} aria-invalid={!!errores.fechaAlta} />
        </Campo>
      </div>
      <Campo etiqueta="Estado">
        <Segmentado
          valor={estado}
          onCambio={setEstado}
          opciones={[
            { valor: "Activa", etiqueta: "Activa" },
            { valor: "Inactiva", etiqueta: "Baja" },
          ]}
        />
      </Campo>
      <Boton type="submit" tam="lg" className="w-full" cargando={guardando}>
        Guardar cambios
      </Boton>
    </form>
  );
}
