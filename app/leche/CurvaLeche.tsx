"use client";
import { useEffect, useRef, useState } from "react";
import { diasEntre, fmtFecha, nombreMes } from "@/lib/fechas";
import { num } from "@/lib/formato";
import type { PuntoRitmo } from "@/lib/leche";

const ALTO = 190;
const M = { arriba: 24, derecha: 12, abajo: 24, izquierda: 32 };

/** Curva de la campaña: litros al día en cada recogida. Se recorre con el dedo, el ratón o las flechas. */
export function CurvaLeche({ puntos, pico }: { puntos: PuntoRitmo[]; pico: PuntoRitmo | null }) {
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(340);
  const [activo, setActivo] = useState<number | null>(null);

  useEffect(() => {
    if (!caja.current) return;
    const ro = new ResizeObserver(([e]) => setAncho(e.contentRect.width));
    ro.observe(caja.current);
    return () => ro.disconnect();
  }, []);

  const inicio = puntos[0].fecha;
  const total = Math.max(1, diasEntre(inicio, puntos[puntos.length - 1].fecha));
  const maximo = Math.max(...puntos.map((p) => p.alDia));
  const paso = maximo > 400 ? 200 : maximo > 160 ? 100 : maximo > 60 ? 50 : 20;
  const techo = Math.ceil(maximo / paso) * paso;
  const x = (f: string) => M.izquierda + (diasEntre(inicio, f) / total) * (ancho - M.izquierda - M.derecha);
  const y = (v: number) => ALTO - M.abajo - (v / techo) * (ALTO - M.arriba - M.abajo);

  const linea = puntos.map((p, i) => `${i ? "L" : "M"}${x(p.fecha).toFixed(1)} ${y(p.alDia).toFixed(1)}`).join("");
  const area = `${linea}L${x(puntos[puntos.length - 1].fecha).toFixed(1)} ${y(0)}L${x(inicio).toFixed(1)} ${y(0)}Z`;
  const meses = [...new Set(puntos.map((p) => p.fecha.slice(0, 7)))].filter((m) => `${m}-01` >= inicio && x(`${m}-01`) < ancho - 24);
  const marcas = Array.from({ length: techo / paso + 1 }, (_, i) => i * paso);

  const buscar = (clientX: number) => {
    const r = caja.current?.getBoundingClientRect();
    if (!r) return;
    const px = clientX - r.left;
    let mejor = 0;
    puntos.forEach((p, i) => {
      if (Math.abs(x(p.fecha) - px) < Math.abs(x(puntos[mejor].fecha) - px)) mejor = i;
    });
    setActivo(mejor);
  };

  const sel = activo !== null ? puntos[activo] : null;
  return (
    <div
      ref={caja}
      className="relative touch-pan-y select-none rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
      tabIndex={0}
      role="img"
      aria-label={`Litros al día durante la campaña.${pico ? ` Máximo ${Math.round(pico.alDia)} el ${fmtFecha(pico.fecha)}.` : ""} Los datos están en la lista por meses.`}
      onPointerMove={(e) => buscar(e.clientX)}
      onPointerDown={(e) => buscar(e.clientX)}
      onPointerLeave={() => setActivo(null)}
      onBlur={() => setActivo(null)}
      onKeyDown={(e) => {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        setActivo((a) => Math.min(puntos.length - 1, Math.max(0, a === null ? (d > 0 ? 0 : puntos.length - 1) : a + d)));
      }}
    >
      <svg width="100%" height={ALTO} aria-hidden>
        {marcas.map((v) => (
          <g key={v}>
            <line x1={M.izquierda} x2={ancho - M.derecha} y1={y(v)} y2={y(v)} className="stroke-gray-200" />
            <text x={M.izquierda - 6} y={y(v) + 4} textAnchor="end" className="fill-gray-500 text-[11px] tabular-nums">
              {v}
            </text>
          </g>
        ))}
        {meses.map((m) => (
          <text key={m} x={x(`${m}-01`)} y={ALTO - 6} className="fill-gray-500 text-[11px]">
            {nombreMes(Number(m.slice(5, 7)), true)}
          </text>
        ))}
        <path d={area} className="fill-sky-600/10" />
        <path d={linea} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-sky-600" />
        {pico && !sel && (
          <>
            <circle cx={x(pico.fecha)} cy={y(pico.alDia)} r={5} strokeWidth={2} className="fill-sky-600 stroke-white" />
            <text x={Math.min(Math.max(x(pico.fecha), M.izquierda + 30), ancho - 40)} y={y(pico.alDia) - 10} textAnchor="middle" className="fill-gray-900 text-xs font-semibold">
              {Math.round(pico.alDia)} L/día
            </text>
          </>
        )}
        {sel && (
          <>
            <line x1={x(sel.fecha)} x2={x(sel.fecha)} y1={M.arriba} y2={y(0)} className="stroke-gray-400" />
            <circle cx={x(sel.fecha)} cy={y(sel.alDia)} r={5} strokeWidth={2} className="fill-sky-600 stroke-white" />
          </>
        )}
      </svg>
      {sel && (
        <div
          className="pointer-events-none absolute top-0 w-36 rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs text-gray-300 shadow-lg"
          style={{ left: Math.min(Math.max(x(sel.fecha) - 72, 0), Math.max(0, ancho - 144)) }}
        >
          <p className="text-sm font-semibold text-white">{Math.round(sel.alDia)} L al día</p>
          <p>
            {fmtFecha(sel.fecha)} · {num(sel.litros)} L{sel.dias > 2 && ` en ${sel.dias} días`}
          </p>
        </div>
      )}
    </div>
  );
}
