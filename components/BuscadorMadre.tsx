"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { Crotal } from "./Crotal";
import { Buscador, Insignia } from "./ui";
import { db } from "@/lib/supabase/client";
import { traerMadres } from "@/lib/datos";
import { coincideCrotal, normalizarCrotal } from "@/lib/crotal";
import { edadTexto } from "@/lib/fechas";
import { useCarga } from "@/lib/hooks";
import type { Madre } from "@/lib/tipos";

/**
 * Buscador de madres por crotal (vale con los últimos dígitos).
 * En modo `multiple` permite elegir varias (p. ej. para poner esponjas a un lote).
 */
export function BuscadorMadre({
  seleccionadas,
  onCambio,
  multiple = false,
  soloActivas = true,
  idInicial,
  autoFocus,
}: {
  seleccionadas: Madre[];
  onCambio: (madres: Madre[]) => void;
  multiple?: boolean;
  soloActivas?: boolean;
  idInicial?: number;
  autoFocus?: boolean;
}) {
  const [busqueda, setBusqueda] = useState("");
  const { datos: madres = [], cargando } = useCarga(() =>
    traerMadres(db(), "id, numero_crotal_adulto, estado, raza, fecha_nacimiento, madre_id, fecha_alta, cria_origen_id"),
  );

  // Preselección (p. ej. al venir desde la ficha de una madre)
  const preseleccionada = useRef(false);
  useEffect(() => {
    if (preseleccionada.current || !idInicial || madres.length === 0) return;
    const m = madres.find((x) => x.id === idInicial);
    if (m) {
      preseleccionada.current = true;
      onCambio([m]);
    }
  }, [idInicial, madres, onCambio]);

  const disponibles = useMemo(
    () => madres.filter((m) => !soloActivas || m.estado === "Activa"),
    [madres, soloActivas],
  );
  const idsSeleccionadas = new Set(seleccionadas.map((m) => m.id));

  const resultados = useMemo(() => {
    const q = normalizarCrotal(busqueda);
    if (!q) return [];
    return disponibles
      .filter((m) => coincideCrotal(m.numero_crotal_adulto, q))
      .sort((a, b) => {
        // Primero las que terminan en lo buscado (lo normal es buscar por los últimos dígitos)
        const fa = normalizarCrotal(a.numero_crotal_adulto).endsWith(q) ? 0 : 1;
        const fb = normalizarCrotal(b.numero_crotal_adulto).endsWith(q) ? 0 : 1;
        return fa - fb || a.numero_crotal_adulto.localeCompare(b.numero_crotal_adulto);
      })
      .slice(0, 8);
  }, [busqueda, disponibles]);

  const elegir = (m: Madre) => {
    if (multiple) {
      if (!idsSeleccionadas.has(m.id)) onCambio([...seleccionadas, m]);
    } else onCambio([m]);
    setBusqueda("");
  };

  // Modo una sola madre ya elegida: tarjeta con botón para cambiar
  if (!multiple && seleccionadas[0]) {
    const m = seleccionadas[0];
    return (
      <div className="flex items-center gap-3 rounded-xl border-2 border-emerald-600 bg-emerald-50/50 px-3.5 py-3">
        <Check className="size-5 shrink-0 text-emerald-700" aria-hidden />
        <div className="min-w-0 flex-1">
          <Crotal valor={m.numero_crotal_adulto} />
          <p className="text-xs text-gray-600">
            {m.raza ?? "Raza sin indicar"} · {edadTexto(m.fecha_nacimiento)}
            {m.estado !== "Activa" && " · Inactiva"}
          </p>
        </div>
        <button type="button" onClick={() => onCambio([])} className="text-sm font-semibold text-emerald-800 underline-offset-2 hover:underline">
          Cambiar
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div
        onKeyDown={(e) => {
          if (e.key === "Enter" && resultados[0]) {
            e.preventDefault();
            elegir(resultados[0]);
          }
        }}
      >
        <Buscador
          valor={busqueda}
          onCambio={setBusqueda}
          autoFocus={autoFocus}
          placeholder={cargando ? "Cargando madres…" : "Crotal o últimos dígitos (p. ej. 4825)"}
        />
      </div>

      {busqueda && (
        <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white">
          {resultados.length === 0 && (
            <li className="px-4 py-3 text-sm text-gray-500">
              Ninguna madre {soloActivas ? "activa " : ""}con «{busqueda}»
            </li>
          )}
          {resultados.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => elegir(m)}
                disabled={idsSeleccionadas.has(m.id)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 disabled:opacity-50"
              >
                <Crotal valor={m.numero_crotal_adulto} tam="sm" className="flex-1" />
                <span className="text-xs text-gray-500">{edadTexto(m.fecha_nacimiento)}</span>
                {idsSeleccionadas.has(m.id) && <Check className="size-4 text-emerald-600" />}
              </button>
            </li>
          ))}
        </ul>
      )}

      {multiple && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <button
              type="button"
              onClick={() => onCambio(disponibles)}
              className="font-semibold text-emerald-800 hover:underline"
              disabled={cargando}
            >
              Todas las {soloActivas ? "activas" : "madres"} ({disponibles.length})
            </button>
            {seleccionadas.length > 0 && (
              <>
                <span className="text-gray-300">·</span>
                <button type="button" onClick={() => onCambio([])} className="font-semibold text-gray-600 hover:underline">
                  Quitar todas
                </button>
              </>
            )}
          </div>
          {seleccionadas.length > 0 && (
            <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
              {seleccionadas.length > 40 ? (
                <Insignia tono="verde">{seleccionadas.length} madres seleccionadas</Insignia>
              ) : (
                seleccionadas.map((m) => (
                  <span key={m.id} className="inline-flex items-center gap-1 rounded-full bg-gray-100 py-1 pl-3 pr-1 text-sm">
                    <span className="tabular-nums text-gray-800">…{m.numero_crotal_adulto.slice(-5)}</span>
                    <button
                      type="button"
                      aria-label={`Quitar ${m.numero_crotal_adulto}`}
                      onClick={() => onCambio(seleccionadas.filter((x) => x.id !== m.id))}
                      className="grid size-6 place-items-center rounded-full text-gray-500 hover:bg-gray-200"
                    >
                      <X className="size-3.5" />
                    </button>
                  </span>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
