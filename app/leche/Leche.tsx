"use client";
import { useMemo, useState } from "react";
import { ChevronDown, Milk, Plus, Trash2, TriangleAlert } from "lucide-react";
import { CurvaLeche } from "./CurvaLeche";
import { BotonConfirmar, Hoja, useAvisos } from "@/components/interactivos";
import { Aviso, Boton, Campo, Contenido, Encabezado, ErrorCarga, Esqueleto, Fichas, Insignia, Seccion, Segmentado, Tarjeta, Vacio, claseInput } from "@/components/ui";
import { mensajeError, traerCrias, traerMadres } from "@/lib/datos";
import { fmtFecha, hoyISO, mesAnio, nombreMes, validarFecha } from "@/lib/fechas";
import { num, plural } from "@/lib/formato";
import { useCarga, useEstadoSesion } from "@/lib/hooks";
import { avisoLitros, campanaDe, campanasConLeche, resumirCampana, traerRecogidas, type Recogida, type ResumenLeche } from "@/lib/leche";
import { db } from "@/lib/supabase/client";
import type { Madre } from "@/lib/tipos";
import { animalesEnSupresion, traerTratamientos, type Tratamiento } from "@/lib/tratamientos";

export function Leche({ abrirNueva }: { abrirNueva: boolean }) {
  const avisar = useAvisos();
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const sb = db();
    const [recogidas, crias, madres, tratamientos] = await Promise.all([
      traerRecogidas(sb),
      traerCrias(sb, "id, id_madre_vinculada, fecha_nacimiento"),
      traerMadres(sb),
      traerTratamientos(sb),
    ]);
    return { recogidas, crias, madres: madres.filter((m) => m.estado === "Activa"), tratamientos };
  });
  const [campana, setCampana] = useEstadoSesion("leche.campana", "");
  // null = cerrado, "nueva" = formulario vacío, o la recogida que se edita
  const [editando, setEditando] = useState<Recogida | "nueva" | null>(abrirNueva ? "nueva" : null);

  const campanas = useMemo(() => campanasConLeche(datos?.recogidas ?? []), [datos]);
  const actual = campanas.includes(campana) ? campana : (campanas[0] ?? campanaDe(hoyISO()));
  const resumen = useMemo(() => (datos ? resumirCampana(datos.recogidas, datos.crias, actual) : null), [datos, actual]);
  const anterior = useMemo(() => (datos ? resumirCampana(datos.recogidas, datos.crias, String(Number(actual) - 1)) : null), [datos, actual]);

  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />;

  return (
    <>
      <Encabezado
        titulo="Leche"
        subtitulo={cargando ? "Cargando…" : resumen ? `Campaña ${actual}` : "Sin recogidas"}
        atras="/"
        acciones={
          <Boton variante="fantasma" tam="sm" icono={<Plus className="size-4" />} onClick={() => setEditando("nueva")}>
            Recogida
          </Boton>
        }
      />
      {cargando ? (
        <Esqueleto filas={6} />
      ) : (
        <Contenido>
          {campanas.length > 1 && <Fichas etiqueta="Campaña" valor={actual} onCambio={setCampana} opciones={campanas.map((c) => ({ valor: c, etiqueta: c }))} />}
          {!resumen ? (
            <Vacio
              icono={<Milk className="size-10" />}
              titulo="Aún no hay recogidas de leche"
              texto="Apunta los litros cada vez que pase el camión y aquí verás la campaña."
              accion={<Boton onClick={() => setEditando("nueva")}>Apuntar recogida</Boton>}
            />
          ) : (
            <Campana r={resumen} anterior={anterior} onEditar={setEditando} />
          )}
        </Contenido>
      )}

      <Hoja abierta={editando !== null} onCerrar={() => setEditando(null)} titulo={editando === "nueva" ? "Apuntar recogida" : "Editar recogida"}>
        {editando !== null && datos && (
          <FormRecogida
            key={editando === "nueva" ? "nueva" : editando.id}
            recogida={editando === "nueva" ? null : editando}
            todas={datos.recogidas}
            madres={datos.madres}
            tratamientos={datos.tratamientos}
            onHecho={(mensaje) => {
              setEditando(null);
              avisar(mensaje);
              recargar();
            }}
          />
        )}
      </Hoja>
    </>
  );
}

function Campana({ r, anterior, onEditar }: { r: ResumenLeche; anterior: ResumenLeche | null; onEditar: (x: Recogida) => void }) {
  const maxMes = Math.max(...r.porMes.map((m) => m.litros));
  const conInhibidores = r.recogidas.filter((x) => x.inhibidores);
  const cambio = anterior ? Math.round((r.total / anterior.total - 1) * 100) : null;
  return (
    <>
      <div className="rounded-2xl bg-gray-900 p-5 text-white">
        <p className="text-sm text-gray-300">Leche entregada</p>
        <p className="mt-1 text-4xl font-bold tracking-tight">{num(r.total)} L</p>
        <p className="mt-1 text-sm text-gray-300">
          {plural(r.recogidas.length, "recogida")} · del {fmtFecha(r.desde)} al {fmtFecha(r.hasta)}
        </p>
        {cambio !== null && (
          <p className="mt-1 text-sm text-gray-300">
            {cambio >= 0 ? "+" : "−"}
            {Math.abs(cambio)} % frente a {anterior?.campana}
          </p>
        )}
      </div>

      {conInhibidores.length > 0 && (
        <Aviso tono="rojo" icono={<TriangleAlert className="size-5" />} titulo={`${plural(conInhibidores.length, "recogida")} con inhibidores`}>
          {conInhibidores.map((x) => fmtFecha(x.fecha)).join(", ")}
        </Aviso>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Cifra etiqueta="Por oveja parida" valor={r.litrosPorOveja !== null ? `${Math.round(r.litrosPorOveja)} L` : "—"} detalle={r.ovejasParidas ? `${num(r.ovejasParidas)} ovejas parieron` : "Sin partos en la campaña"} />
        <Cifra etiqueta="Máximo al día" valor={r.pico ? `${Math.round(r.pico.alDia)} L` : "—"} detalle={r.pico ? fmtFecha(r.pico.fecha) : "Falta otra recogida"} />
        <Cifra etiqueta="Mejor mes" valor={r.mejorMes ? `${num(Math.round(r.mejorMes.litros))} L` : "—"} detalle={r.mejorMes ? <span className="capitalize">{nombreMes(Number(r.mejorMes.mes.slice(5, 7)))}</span> : undefined} />
        <Cifra etiqueta="Duración" valor={plural(r.dias, "día")} detalle="De la primera a la última recogida" />
      </div>

      {r.ritmo.length > 1 && (
        <Seccion titulo="Litros al día">
          <Tarjeta className="px-2 py-3">
            <CurvaLeche puntos={r.ritmo} pico={r.pico} />
          </Tarjeta>
        </Seccion>
      )}

      <Seccion titulo="Litros por mes">
        <Tarjeta className="p-4">
          <div className="flex h-36 items-end gap-1" role="img" aria-label={r.porMes.map((m) => `${mesAnio(m.mes)}: ${num(Math.round(m.litros))} litros`).join(", ")}>
            {r.porMes.map((m) => (
              <div key={m.mes} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[11px] tabular-nums text-gray-700">{num(Math.round(m.litros))}</span>
                <div className="w-full max-w-6 rounded-t bg-sky-600" style={{ height: `${(m.litros / maxMes) * 80}%`, minHeight: 2 }} />
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex gap-1">
            {r.porMes.map((m) => (
              <span key={m.mes} className="flex-1 text-center text-[11px] text-gray-500">
                {nombreMes(Number(m.mes.slice(5, 7)), true)}
              </span>
            ))}
          </div>
        </Tarjeta>
      </Seccion>

      <Seccion titulo="Recogidas">
        <div className="space-y-2">
          {[...r.porMes].reverse().map((m) => (
            <details key={m.mes} className="group overflow-hidden rounded-2xl border border-gray-200 bg-white">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-gray-50 [&::-webkit-details-marker]:hidden">
                <span className="flex-1">
                  <span className="block font-medium capitalize text-gray-900">{mesAnio(m.mes)}</span>
                  <span className="block text-sm text-gray-500">
                    {plural(m.recogidas.length, "recogida")} · media {num(Math.round(m.litros / m.recogidas.length))} L
                  </span>
                </span>
                <span className="font-semibold tabular-nums">{num(m.litros)} L</span>
                <ChevronDown className="size-4 text-gray-400 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <ul className="divide-y divide-gray-100 border-t border-gray-100">
                {m.recogidas.map((x) => {
                  const ritmo = r.ritmo.find((p) => p.fecha === x.fecha);
                  return (
                    <li key={x.id}>
                      <button type="button" onClick={() => onEditar(x)} className="flex w-full items-center gap-2 px-4 py-2.5 text-left hover:bg-gray-50">
                        <span className="flex-1">
                          <span className="block text-sm text-gray-900">{fmtFecha(x.fecha)}</span>
                          {(ritmo || x.observaciones) && (
                            <span className="block text-xs text-gray-500">
                              {[ritmo && `${Math.round(ritmo.alDia)} al día${ritmo.dias > 2 ? ` (${ritmo.dias} días)` : ""}`, x.observaciones].filter(Boolean).join(" · ")}
                            </span>
                          )}
                        </span>
                        {x.inhibidores && <Insignia tono="rojo">Inhibidores</Insignia>}
                        {x.muestra && <Insignia tono="gris">Muestra</Insignia>}
                        <span className="w-16 text-right font-medium tabular-nums">{num(x.litros)} L</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </details>
          ))}
        </div>
      </Seccion>
    </>
  );
}

function Cifra({ etiqueta, valor, detalle }: { etiqueta: string; valor: string; detalle?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4">
      <p className="text-sm font-medium text-gray-600">{etiqueta}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight text-gray-900">{valor}</p>
      {detalle && <p className="mt-0.5 text-xs text-gray-500">{detalle}</p>}
    </div>
  );
}

const SI_NO: { valor: "si" | "no"; etiqueta: string }[] = [
  { valor: "no", etiqueta: "No" },
  { valor: "si", etiqueta: "Sí" },
];

function FormRecogida({ recogida, todas, madres, tratamientos, onHecho }: { recogida: Recogida | null; todas: Recogida[]; madres: Madre[]; tratamientos: Tratamiento[]; onHecho: (mensaje: string) => void }) {
  const avisar = useAvisos();
  const [fecha, setFecha] = useState(recogida?.fecha.slice(0, 10) ?? hoyISO());
  const [litros, setLitros] = useState(recogida ? String(recogida.litros).replace(".", ",") : "");
  const [muestra, setMuestra] = useState<"si" | "no">(recogida?.muestra ? "si" : "no");
  const [inhibidores, setInhibidores] = useState<"si" | "no">(recogida?.inhibidores ? "si" : "no");
  const [observaciones, setObservaciones] = useState(recogida?.observaciones ?? "");
  const [errores, setErrores] = useState<Record<string, string | null>>({});
  const [duda, setDuda] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const otras = todas.filter((r) => r.id !== recogida?.id);
  const valor = Number(litros.replace(",", "."));
  const enSupresion = useMemo(() => {
    const s = animalesEnSupresion(tratamientos, madres, fecha || hoyISO()).madres;
    return madres.filter((m) => s.get(m.id)?.leche);
  }, [tratamientos, madres, fecha]);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = {
      fecha: validarFecha(fecha) ?? (otras.some((r) => r.fecha.slice(0, 10) === fecha) ? "Ese día ya tiene una recogida apuntada" : null),
      litros: valor > 0 && valor < 100000 ? null : "Pon los litros",
    };
    setErrores(err);
    if (err.fecha || err.litros) return setDuda(null);
    const aviso = avisoLitros(otras, fecha, valor);
    if (aviso && aviso !== duda) return setDuda(aviso); // a la segunda se guarda

    setGuardando(true);
    const fila = { fecha, litros: Math.round(valor * 10) / 10, muestra: muestra === "si", inhibidores: inhibidores === "si", observaciones: observaciones.trim() || null };
    const tabla = db().from("leche_recogidas");
    const { error } = await (recogida ? tabla.update(fila).eq("id", recogida.id) : tabla.insert(fila));
    setGuardando(false);
    if (error) return avisar(error.code === "23505" ? "Ese día ya tiene una recogida apuntada" : mensajeError(error), "error");
    onHecho(recogida ? "Recogida corregida" : `${num(fila.litros)} litros apuntados el ${fmtFecha(fecha)}`);
  };

  const borrar = async () => {
    if (!recogida) return;
    const { error } = await db().from("leche_recogidas").delete().eq("id", recogida.id);
    if (error) return avisar(mensajeError(error), "error");
    onHecho("Recogida eliminada");
  };

  return (
    <form onSubmit={guardar} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Litros" htmlFor="l-litros" error={errores.litros}>
          <input id="l-litros" inputMode="decimal" autoFocus={!recogida} className={claseInput} value={litros} onChange={(e) => setLitros(e.target.value)} placeholder="0" aria-invalid={!!errores.litros} />
        </Campo>
        <Campo etiqueta="Fecha" htmlFor="l-fecha" error={errores.fecha}>
          <input id="l-fecha" type="date" className={claseInput} value={fecha} max={hoyISO()} onChange={(e) => setFecha(e.target.value)} aria-invalid={!!errores.fecha} />
        </Campo>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="¿Cogieron muestra?">
          <Segmentado etiqueta="Muestra" valor={muestra} onCambio={setMuestra} opciones={SI_NO} />
        </Campo>
        <Campo etiqueta="¿Inhibidores?">
          <Segmentado etiqueta="Inhibidores" valor={inhibidores} onCambio={setInhibidores} opciones={SI_NO} />
        </Campo>
      </div>
      <Campo etiqueta="Observaciones (opcional)" htmlFor="l-obs">
        <input id="l-obs" className={claseInput} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Ej.: cambio de pienso, sequé 20 ovejas…" />
      </Campo>
      {enSupresion.length > 0 && (
        <Aviso tono="rojo" icono={<TriangleAlert className="size-5" />} titulo={`${plural(enSupresion.length, "oveja")} con la leche en supresión`}>
          {enSupresion
            .slice(0, 12)
            .map((m) => `…${m.numero_crotal_adulto.slice(-5)}`)
            .join(", ")}
          {enSupresion.length > 12 && ` y ${enSupresion.length - 12} más`}. Su leche no puede ir al tanque.
        </Aviso>
      )}
      {duda && (
        <Aviso tono="ambar" titulo="Revisa los litros">
          {duda} Si es correcto, pulsa otra vez.
        </Aviso>
      )}
      <Boton type="submit" tam="lg" className="w-full" cargando={guardando}>
        {duda ? "Guardar igualmente" : recogida ? "Guardar cambios" : "Apuntar"}
      </Boton>
      {recogida && (
        <BotonConfirmar onConfirmar={borrar} icono={<Trash2 className="size-4" />} className="w-full">
          Eliminar recogida
        </BotonConfirmar>
      )}
    </form>
  );
}
