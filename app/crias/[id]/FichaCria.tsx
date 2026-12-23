"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DoorOpen, Gift, HeartCrack, Pencil, Pill, Tag, Trash2, Undo2 } from "lucide-react";
import { Crotal, IconoSexo } from "@/components/Crotal";
import { AvisoSupresion } from "@/components/Supresion";
import { IconoOveja } from "@/components/iconos";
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
  Seccion,
  Segmentado,
  Tarjeta,
  claseInput,
} from "@/components/ui";
import { etiquetaDestino, tonoDestino } from "@/lib/config";
import { normalizarCrotal } from "@/lib/crotal";
import { apuntarDiario, mensajeError, traerMadres } from "@/lib/datos";
import { mapaAdultas } from "@/lib/estadisticas";
import { edadTexto, fmtFecha, hoyISO, validarFecha } from "@/lib/fechas";
import { cn, eur, nombrePropio } from "@/lib/formato";
import { useCarga } from "@/lib/hooks";
import { db } from "@/lib/supabase/client";
import { supresionEn, traerTratamientos, type Tratamiento } from "@/lib/tratamientos";
import type { Cria, Destino, Madre } from "@/lib/tipos";

const OPCIONES: { valor: Destino; titulo: string; texto: string; Icono: typeof Tag; color: string }[] = [
  { valor: "Venta", titulo: "Venta", texto: "Cliente y precio", Icono: Tag, color: "text-emerald-700 bg-emerald-50" },
  { valor: "Recria", titulo: "Recría", texto: "Se queda como madre", Icono: IconoOveja as unknown as typeof Tag, color: "text-violet-700 bg-violet-50" },
  { valor: "Regalo", titulo: "Regalo", texto: "Sale sin cobrar", Icono: Gift, color: "text-amber-700 bg-amber-50" },
  { valor: "Baja", titulo: "Baja", texto: "Muerte", Icono: HeartCrack, color: "text-red-700 bg-red-50" },
  { valor: "Salida", titulo: "Ya no está", texto: "No se sabe qué pasó", Icono: DoorOpen, color: "text-gray-700 bg-gray-100" },
];

export function FichaCria({ id }: { id: number }) {
  const router = useRouter();
  const avisar = useAvisos();
  const [cambiando, setCambiando] = useState(false);
  const [editando, setEditando] = useState(false);
  const [borrando, setBorrando] = useState(false);

  const { datos, error, cargando, recargar } = useCarga(async () => {
    const sb = db();
    const { data: cria, error } = await sb.from("crias").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!cria) return null;
    const [hermanas, todas, clientes, tratamientos] = await Promise.all([
      sb.from("crias").select("*").eq("id_madre_vinculada", cria.id_madre_vinculada),
      traerMadres(sb),
      sb.from("crias").select("cliente_venta").not("cliente_venta", "is", null).order("fecha_venta", { ascending: false }).limit(1000),
      traerTratamientos(sb),
    ]);
    const madre = todas.find((m) => m.id === cria.id_madre_vinculada);
    const adulta = mapaAdultas(todas, (hermanas.data ?? []) as Cria[]).get(cria.id);
    const listaClientes = [...new Set((clientes.data ?? []).map((c) => nombrePropio(c.cliente_venta)).filter(Boolean))];
    return { cria: cria as Cria, madre, adulta, todas, clientes: listaClientes, tratamientos: tratamientos.filter((t) => t.id_cria === cria.id) };
  }, [id]);

  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />;
  if (cargando) return <><Encabezado titulo="Cría" atras="/crias" /><Esqueleto filas={3} /></>;
  if (!datos)
    return (
      <>
        <Encabezado titulo="Cría" atras="/crias" />
        <Contenido>
          <Aviso tono="rojo" titulo="No se encuentra esta cría">Puede que se haya borrado.</Aviso>
        </Contenido>
      </>
    );

  const { cria, madre, adulta } = datos;
  const supresion = supresionEn(datos.tratamientos);

  const borrar = async () => {
    setBorrando(true);
    const { error } = await db().from("crias").delete().eq("id", cria.id);
    setBorrando(false);
    if (error) return avisar(mensajeError(error), "error");
    avisar(`Cría ${cria.crotal_nacimiento} eliminada`);
    router.push("/crias");
  };

  return (
    <>
      <Encabezado
        titulo={`Cría ${cria.crotal_nacimiento}`}
        subtitulo={madre ? `Hija de …${madre.numero_crotal_adulto.slice(-5)}` : undefined}
        atras="/crias"
        acciones={
          <Boton variante="fantasma" tam="sm" icono={<Pencil className="size-4" />} onClick={() => setEditando(true)}>
            Editar
          </Boton>
        }
      />
      <Contenido>
        <Tarjeta className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <IconoSexo sexo={cria.sexo} className="size-6" />
              <Crotal valor={cria.crotal_nacimiento} tam="lg" />
            </div>
            <Insignia tono={tonoDestino(cria.destino)}>{etiquetaDestino(cria.destino)}</Insignia>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
            <Detalle etiqueta="Nacida">
              {fmtFecha(cria.fecha_nacimiento)} <span className="text-gray-500">({edadTexto(cria.fecha_nacimiento)})</span>
            </Detalle>
            <Detalle etiqueta="Sexo">{cria.sexo || "Sin indicar"}</Detalle>
            <Detalle etiqueta="Madre">
              {madre ? (
                <Link href={`/madres/${madre.id}`} className="text-emerald-700 underline-offset-2 hover:underline">
                  {madre.numero_crotal_adulto}
                </Link>
              ) : (
                "—"
              )}
            </Detalle>
            <Detalle etiqueta="Nº de orden">{cria.numero_orden || "—"}</Detalle>
            {cria.destino === "Venta" && (
              <>
                <Detalle etiqueta="Cliente">{nombrePropio(cria.cliente_venta) || "—"}</Detalle>
                <Detalle etiqueta="Precio">
                  {cria.precio_venta != null ? eur(cria.precio_venta) : "Sin precio"} · {fmtFecha(cria.fecha_venta)}
                </Detalle>
              </>
            )}
          </div>
          {cria.destino === "Recria" && (
            <div className="mt-3">
              {adulta ? (
                <Link href={`/madres/${adulta.id}`} className="inline-flex items-center gap-2 rounded-xl bg-violet-50 px-3 py-2 text-sm font-medium text-violet-800 hover:bg-violet-100">
                  <IconoOveja className="size-4" /> Ficha de adulta: {adulta.numero_crotal_adulto}
                </Link>
              ) : (
                <Aviso tono="ambar">Pasó a recría pero no se encuentra su ficha de madre adulta.</Aviso>
              )}
            </div>
          )}
        </Tarjeta>

        {!cria.destino && supresion && <AvisoSupresion s={supresion} />}

        {!cria.destino || cambiando ? (
          <Seccion titulo={cria.destino ? "Cambiar destino" : "¿Qué destino tiene?"}>
            <FormDestino
              datos={datos}
              onCancelar={cria.destino ? () => setCambiando(false) : undefined}
              onHecho={(msg) => {
                setCambiando(false);
                avisar(msg);
                recargar();
              }}
            />
          </Seccion>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Boton variante="secundario" onClick={() => setCambiando(true)}>
              Cambiar destino
            </Boton>
            <BotonConfirmar
              variante="secundario"
              confirmar="¿Volver a finca?"
              icono={<Undo2 className="size-4" />}
              onConfirmar={async () => {
                if (cria.destino === "Recria" && adulta) {
                  return avisar("Tiene ficha de madre adulta: bórrala o cámbiale el estado antes de devolverla a finca.", "error");
                }
                const sb = db();
                const { error } = await sb
                  .from("crias")
                  .update({ destino: null, cliente_venta: null, precio_venta: null, fecha_venta: null })
                  .eq("id", cria.id);
                if (error) return avisar(mensajeError(error), "error");
                await apuntarDiario(sb, [{ tipo: "Finca", crotal_animal: cria.crotal_nacimiento, descripcion: `Movimiento: vuelve a finca (antes ${etiquetaDestino(cria.destino)})` }]);
                avisar("La cría vuelve a estar en finca");
                recargar();
              }}
            >
              Volver a finca
            </BotonConfirmar>
          </div>
        )}

        {!cria.destino && (
          <BotonEnlace href={`/tratamientos/nuevo?cria=${cria.id}`} variante="secundario" className="w-full" icono={<Pill className="size-4" />}>
            Apuntar tratamiento{datos.tratamientos.length > 0 && ` (lleva ${datos.tratamientos.length})`}
          </BotonEnlace>
        )}

        <div className="pt-4">
          <BotonConfirmar onConfirmar={borrar} cargando={borrando} icono={<Trash2 className="size-4" />} className="w-full" confirmar="¿Eliminar la cría? Pulsa otra vez">
            Eliminar cría (registro erróneo)
          </BotonConfirmar>
        </div>
      </Contenido>

      <Hoja abierta={editando} onCerrar={() => setEditando(false)} titulo="Editar cría">
        <FormEditarCria
          cria={cria}
          madre={madre}
          adulta={adulta}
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

type DatosFicha = { cria: Cria; madre?: Madre; adulta?: Madre; todas: Madre[]; clientes: string[]; tratamientos: Tratamiento[] };

function FormDestino({ datos, onHecho, onCancelar }: { datos: DatosFicha; onHecho: (msg: string) => void; onCancelar?: () => void }) {
  const { cria, madre, adulta, todas, clientes, tratamientos } = datos;
  const [destino, setDestino] = useState<Destino | null>(null);
  const [cliente, setCliente] = useState("");
  const [precio, setPrecio] = useState("");
  const [fechaVenta, setFechaVenta] = useState(hoyISO());
  const [crotalAdulta, setCrotalAdulta] = useState("");
  const [nota, setNota] = useState("");
  const [errores, setErrores] = useState<Record<string, string | null>>({});
  const [guardando, setGuardando] = useState(false);
  const avisar = useAvisos();

  const plazo = supresionEn(tratamientos, fechaVenta || hoyISO());
  const bloqueo = plazo?.carne ? plazo : null;

  const opciones = useMemo(() => OPCIONES.filter((o) => o.valor !== cria.destino), [cria.destino]);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destino) return;
    const err: Record<string, string | null> = {};
    if (destino === "Venta") {
      err.cliente = cliente.trim() ? null : "Pon el cliente";
      err.precio = Number(precio.replace(",", ".")) > 0 ? null : "Pon un precio mayor que 0";
      err.fechaVenta = validarFecha(fechaVenta) ?? (fechaVenta < cria.fecha_nacimiento ? "No puede venderse antes de nacer" : null);
    }
    const crotalNuevo = normalizarCrotal(crotalAdulta);
    if (destino === "Recria") {
      err.crotalAdulta = !crotalNuevo
        ? "Pon el crotal definitivo"
        : todas.some((m) => normalizarCrotal(m.numero_crotal_adulto) === crotalNuevo)
          ? "Ya hay una madre con ese crotal"
          : null;
    }
    setErrores(err);
    if (Object.values(err).some(Boolean)) return;

    setGuardando(true);
    const sb = db();
    try {
      if (destino === "Recria") {
        const ficha = {
          numero_crotal_adulto: crotalNuevo,
          madre_id: madre?.numero_crotal_adulto ?? null,
          fecha_nacimiento: cria.fecha_nacimiento,
          estado: "Activa",
          raza: madre?.raza ?? null,
          fecha_alta: hoyISO(),
          cria_origen_id: cria.id,
        };
        let res = await sb.from("madres").insert(ficha).select("id").single();
        if (res.error?.code === "PGRST204") {
          // Aún no se ha aplicado 01_esquema_mejoras.sql: guardar sin el vínculo directo
          const { cria_origen_id: _omitido, ...sinVinculo } = ficha;
          void _omitido;
          res = await sb.from("madres").insert(sinVinculo).select("id").single();
        }
        if (res.error) throw res.error;
        const { error } = await sb.from("crias").update({ destino: "Recria", cliente_venta: null, precio_venta: null, fecha_venta: null }).eq("id", cria.id);
        if (error) {
          await sb.from("madres").delete().eq("id", res.data.id); // deshacer para no dejar fichas a medias
          throw error;
        }
      } else if (destino === "Venta") {
        const { error } = await sb
          .from("crias")
          .update({ destino, cliente_venta: nombrePropio(cliente), precio_venta: Number(precio.replace(",", ".")), fecha_venta: fechaVenta })
          .eq("id", cria.id);
        if (error) throw error;
      } else {
        const { error } = await sb.from("crias").update({ destino, cliente_venta: null, precio_venta: null, fecha_venta: null }).eq("id", cria.id);
        if (error) throw error;
      }
      await apuntarDiario(sb, [
        {
          tipo: destino,
          crotal_animal: cria.crotal_nacimiento,
          descripcion: `Movimiento: ${destino}${destino === "Venta" ? ` - Cliente: ${nombrePropio(cliente)} - ${precio} €` : ""}${destino === "Recria" ? ` - Adulta: ${crotalNuevo}` : ""}${nota ? ` - ${nota}` : ""}`,
        },
      ]);
      onHecho(
        destino === "Recria" ? `Pasa a recría como ${crotalNuevo}` : destino === "Venta" ? `Venta registrada: ${eur(Number(precio.replace(",", ".")))}` : `Destino: ${etiquetaDestino(destino)}`,
      );
    } catch (e) {
      avisar(mensajeError(e), "error");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar} className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {opciones.map(({ valor, titulo, texto, Icono, color }) => (
          <button
            key={valor}
            type="button"
            aria-pressed={destino === valor}
            onClick={() => setDestino(valor)}
            className={cn(
              "flex items-center gap-3 rounded-2xl border-2 bg-white p-3 text-left transition-colors",
              destino === valor ? "border-emerald-600 ring-4 ring-emerald-600/10" : "border-gray-200 hover:border-gray-300",
            )}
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

      {cria.destino === "Recria" && adulta && destino && (
        <Aviso tono="ambar">
          La ficha de madre adulta <strong>{adulta.numero_crotal_adulto}</strong> seguirá existiendo. Si fue un error, bórrala o dale de baja desde su ficha.
        </Aviso>
      )}

      {destino === "Venta" && bloqueo && (
        <Aviso tono="rojo" titulo="En supresión: no puede ir a matadero">
          Tiene {bloqueo.medicamentos.join(" y ")} y no queda libre hasta el {fmtFecha(bloqueo.carne)}. Véndela solo si es para vida.
        </Aviso>
      )}

      {destino === "Venta" && (
        <div className="space-y-4">
          <Campo etiqueta="Cliente" htmlFor="cliente" error={errores.cliente}>
            <input id="cliente" className={claseInput} list="clientes" value={cliente} onChange={(e) => setCliente(e.target.value)} aria-invalid={!!errores.cliente} />
            <datalist id="clientes">
              {clientes.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Precio (€)" htmlFor="precio" error={errores.precio}>
              <input id="precio" inputMode="decimal" className={claseInput} value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="0,00" aria-invalid={!!errores.precio} />
            </Campo>
            <Campo etiqueta="Fecha" htmlFor="fventa" error={errores.fechaVenta}>
              <input id="fventa" type="date" className={claseInput} value={fechaVenta} max={hoyISO()} onChange={(e) => setFechaVenta(e.target.value)} aria-invalid={!!errores.fechaVenta} />
            </Campo>
          </div>
        </div>
      )}

      {destino === "Recria" && (
        <Campo
          etiqueta="Crotal definitivo de la adulta"
          htmlFor="crotal-adulta"
          error={errores.crotalAdulta}
          ayuda={crotalAdulta && normalizarCrotal(crotalAdulta) !== crotalAdulta ? `Se guardará como ${normalizarCrotal(crotalAdulta)}` : "Se creará su ficha en el censo de madres"}
        >
          <input id="crotal-adulta" className={claseInput} value={crotalAdulta} onChange={(e) => setCrotalAdulta(e.target.value)} placeholder="ES…" autoCapitalize="characters" aria-invalid={!!errores.crotalAdulta} />
        </Campo>
      )}

      {(destino === "Baja" || destino === "Regalo") && (
        <Campo etiqueta={destino === "Baja" ? "Causa (opcional)" : "A quién (opcional)"} htmlFor="nota">
          <input id="nota" className={claseInput} value={nota} onChange={(e) => setNota(e.target.value)} />
        </Campo>
      )}

      <div className={cn("grid gap-3", onCancelar ? "grid-cols-2" : "grid-cols-1")}>
        {onCancelar && (
          <Boton variante="secundario" tam="lg" onClick={onCancelar}>
            Cancelar
          </Boton>
        )}
        <Boton type="submit" tam="lg" disabled={!destino} cargando={guardando}>
          Guardar destino
        </Boton>
      </div>
    </form>
  );
}

function FormEditarCria({ cria, madre, adulta, onGuardado }: { cria: Cria; madre?: Madre; adulta?: Madre; onGuardado: () => void }) {
  const avisar = useAvisos();
  const [crotal, setCrotal] = useState(cria.crotal_nacimiento);
  const [sexo, setSexo] = useState<"Hembra" | "Macho">(cria.sexo?.toUpperCase() === "MACHO" ? "Macho" : "Hembra");
  const [fecha, setFecha] = useState(cria.fecha_nacimiento?.slice(0, 10) ?? "");
  const [orden, setOrden] = useState(cria.numero_orden ?? "");
  const [errores, setErrores] = useState<Record<string, string | null>>({});
  const [guardando, setGuardando] = useState(false);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const nuevo = normalizarCrotal(crotal);
    const err = {
      crotal: nuevo ? null : "Pon el crotal",
      fecha:
        validarFecha(fecha) ??
        (madre?.fecha_nacimiento && fecha < madre.fecha_nacimiento ? "No puede nacer antes que su madre" : null),
    };
    setErrores(err);
    if (Object.values(err).some(Boolean)) return;
    setGuardando(true);
    const sb = db();
    const { error } = await sb.from("crias").update({ crotal_nacimiento: nuevo, sexo, fecha_nacimiento: fecha, numero_orden: orden.trim() || null }).eq("id", cria.id);
    if (!error && adulta && fecha !== cria.fecha_nacimiento) {
      await sb.from("madres").update({ fecha_nacimiento: fecha }).eq("id", adulta.id);
    }
    setGuardando(false);
    if (error) return avisar(mensajeError(error), "error");
    onGuardado();
  };

  return (
    <form onSubmit={guardar} className="space-y-4">
      <Campo etiqueta="Crotal" htmlFor="ec-crotal" error={errores.crotal} ayuda={crotal && normalizarCrotal(crotal) !== crotal ? `Se guardará como ${normalizarCrotal(crotal)}` : undefined}>
        <input id="ec-crotal" className={claseInput} value={crotal} onChange={(e) => setCrotal(e.target.value)} autoCapitalize="characters" aria-invalid={!!errores.crotal} />
      </Campo>
      <Campo etiqueta="Sexo">
        <Segmentado
          valor={sexo}
          onCambio={setSexo}
          opciones={[
            { valor: "Hembra", etiqueta: <><IconoSexo sexo="Hembra" /> Hembra</> },
            { valor: "Macho", etiqueta: <><IconoSexo sexo="Macho" /> Macho</> },
          ]}
        />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Nacimiento" htmlFor="ec-fecha" error={errores.fecha}>
          <input id="ec-fecha" type="date" className={claseInput} value={fecha} max={hoyISO()} onChange={(e) => setFecha(e.target.value)} aria-invalid={!!errores.fecha} />
        </Campo>
        <Campo etiqueta="Nº de orden" htmlFor="ec-orden">
          <input id="ec-orden" inputMode="numeric" className={claseInput} value={orden} onChange={(e) => setOrden(e.target.value)} />
        </Campo>
      </div>
      <Boton type="submit" tam="lg" className="w-full" cargando={guardando}>
        Guardar cambios
      </Boton>
    </form>
  );
}
