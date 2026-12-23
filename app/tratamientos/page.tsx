"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronDown, Pencil, Pill, Plus, Trash2 } from "lucide-react";
import { CamposTratamiento } from "./CamposTratamiento";
import { Crotal } from "@/components/Crotal";
import { BotonConfirmar, Hoja, useAvisos } from "@/components/interactivos";
import { Aviso, Boton, BotonEnlace, Contenido, Encabezado, ErrorCarga, Esqueleto, Insignia, Seccion, Vacio } from "@/components/ui";
import { enLotes, mensajeError, traerCrias, traerMadres } from "@/lib/datos";
import { fmtFecha, hoyISO } from "@/lib/fechas";
import { plural } from "@/lib/formato";
import { useCarga } from "@/lib/hooks";
import { db } from "@/lib/supabase/client";
import { gruposTratamiento, traerTratamientos, type Tratamiento } from "@/lib/tratamientos";

type Grupo = ReturnType<typeof gruposTratamiento>[number];

export default function Tratamientos() {
  const avisar = useAvisos();
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const sb = db();
    const [todos, madres, crias] = await Promise.all([traerTratamientos(sb), traerMadres(sb, "id, numero_crotal_adulto"), traerCrias(sb, "id, crotal_nacimiento")]);
    return {
      todos,
      crotalMadre: new Map(madres.map((m) => [m.id, m.numero_crotal_adulto])),
      crotalCria: new Map(crias.map((c) => [c.id, c.crotal_nacimiento])),
    };
  });
  const [editando, setEditando] = useState<Grupo | null>(null);
  const [guardando, setGuardando] = useState(false);

  const hoy = hoyISO();
  const { activos, pasados } = useMemo(() => {
    const grupos = gruposTratamiento(datos?.todos ?? []);
    const activo = (g: Grupo) => (g.t.supresion_carne > 0 && hoy < g.carne) || (g.t.supresion_leche > 0 && hoy < g.leche);
    return { activos: grupos.filter(activo), pasados: grupos.filter((g) => !activo(g)) };
  }, [datos, hoy]);

  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />;

  const crotal = (t: Tratamiento) => (t.id_madre !== null ? datos?.crotalMadre.get(t.id_madre) : datos?.crotalCria.get(t.id_cria as number));
  const animales = new Set(activos.flatMap((g) => g.lista.map((t) => `${t.id_madre}|${t.id_cria}`))).size;

  const terminar = (mensaje: string) => {
    setEditando(null);
    avisar(mensaje);
    recargar();
  };

  return (
    <>
      <Encabezado
        titulo="Tratamientos"
        subtitulo={cargando ? "Cargando…" : animales ? `${plural(animales, "animal", "animales")} en supresión` : "Ningún animal en supresión"}
        atras="/incidencias"
        acciones={
          <BotonEnlace href="/tratamientos/nuevo" variante="fantasma" tam="sm" icono={<Plus className="size-4" />}>
            Nuevo
          </BotonEnlace>
        }
      />
      {cargando ? (
        <Esqueleto filas={5} />
      ) : (
        <Contenido>
          {activos.length + pasados.length === 0 && (
            <Vacio
              icono={<Pill className="size-10" />}
              titulo="Aún no hay tratamientos"
              texto="Apunta el medicamento y sus días de supresión. La app te avisará antes de vender el animal o entregar su leche."
              accion={<BotonEnlace href="/tratamientos/nuevo">Apuntar tratamiento</BotonEnlace>}
            />
          )}
          {activos.length > 0 && (
            <Seccion titulo="En supresión ahora">
              <div className="space-y-2">
                {activos.map((g) => (
                  <TarjetaGrupo key={g.clave} g={g} hoy={hoy} crotal={crotal} onEditar={() => setEditando(g)} />
                ))}
              </div>
            </Seccion>
          )}
          {pasados.length > 0 && (
            <Seccion titulo="Terminados">
              <div className="space-y-2">
                {pasados.map((g) => (
                  <TarjetaGrupo key={g.clave} g={g} hoy={hoy} crotal={crotal} onEditar={() => setEditando(g)} />
                ))}
              </div>
            </Seccion>
          )}
        </Contenido>
      )}

      <Hoja abierta={!!editando} onCerrar={() => setEditando(null)} titulo="Corregir tratamiento">
        {editando && datos && (
          <div className="space-y-4">
            {editando.lista.length > 1 && <Aviso tono="ambar">El cambio se aplica a los {editando.lista.length} animales de este tratamiento.</Aviso>}
            <CamposTratamiento
              key={editando.clave}
              inicial={editando.t}
              todos={datos.todos}
              conLeche={editando.t.id_madre !== null}
              boton="Guardar cambios"
              guardando={guardando}
              onGuardar={async (campos) => {
                setGuardando(true);
                let fallo: unknown = null;
                for (const ids of enLotes(editando.lista.map((t) => t.id))) {
                  const { error } = await db().from("tratamientos").update(campos).in("id", ids);
                  if (error) fallo = error;
                }
                setGuardando(false);
                if (fallo) return avisar(mensajeError(fallo), "error");
                terminar("Tratamiento corregido");
              }}
            />
            <BotonConfirmar
              icono={<Trash2 className="size-4" />}
              className="w-full"
              confirmar={`¿Borrar ${editando.lista.length === 1 ? "el registro" : `los ${editando.lista.length} registros`}? Pulsa otra vez`}
              onConfirmar={async () => {
                for (const ids of enLotes(editando.lista.map((t) => t.id))) {
                  const { error } = await db().from("tratamientos").delete().in("id", ids);
                  if (error) return avisar(mensajeError(error), "error");
                }
                terminar("Tratamiento eliminado");
              }}
            >
              Eliminar (registro erróneo)
            </BotonConfirmar>
          </div>
        )}
      </Hoja>
    </>
  );
}

function TarjetaGrupo({ g, hoy, crotal, onEditar }: { g: Grupo; hoy: string; crotal: (t: Tratamiento) => string | undefined; onEditar: () => void }) {
  const { t, lista } = g;
  const conLeche = t.supresion_leche > 0 && hoy < g.leche;
  const conCarne = t.supresion_carne > 0 && hoy < g.carne;
  const animal = t.id_madre !== null ? plural(lista.length, "oveja") : plural(lista.length, "cría");
  return (
    <details className="group overflow-hidden rounded-2xl border border-gray-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-gray-50 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-gray-900">{t.medicamento}</span>
          <span className="block text-sm text-gray-500">
            {lista.length === 1 ? `…${(crotal(t) ?? "?").slice(-5)}` : animal} · {fmtFecha(t.fecha_inicio)}
            {t.fecha_fin > t.fecha_inicio && ` al ${fmtFecha(t.fecha_fin)}`}
          </span>
          {(conLeche || conCarne) && (
            <span className="mt-1.5 flex flex-wrap gap-1.5">
              {conLeche && <Insignia tono="rojo">Leche libre el {fmtFecha(g.leche)}</Insignia>}
              {conCarne && <Insignia tono="rojo">Matadero el {fmtFecha(g.carne)}</Insignia>}
            </span>
          )}
        </span>
        <ChevronDown className="size-4 shrink-0 text-gray-400 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-3 border-t border-gray-100 px-4 py-3">
        <p className="text-sm text-gray-600">
          {[t.motivo && `Motivo: ${t.motivo}`, t.dosis && `Dosis: ${t.dosis}`, `Supresión: carne ${t.supresion_carne} días${t.id_madre !== null ? `, leche ${t.supresion_leche} días` : ""}`, t.observaciones].filter(Boolean).join(" · ")}
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {lista.map((x) => (
            <li key={x.id}>
              <Link href={x.id_madre !== null ? `/madres/${x.id_madre}` : `/crias/${x.id_cria}`} className="inline-flex rounded-full bg-gray-100 px-2.5 py-1 hover:bg-gray-200">
                <Crotal valor={crotal(x)} tam="sm" className="text-sm" />
              </Link>
            </li>
          ))}
        </ul>
        <Boton variante="secundario" tam="sm" icono={<Pencil className="size-4" />} onClick={onEditar}>
          Corregir
        </Boton>
      </div>
    </details>
  );
}
