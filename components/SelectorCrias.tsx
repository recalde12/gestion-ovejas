"use client";
import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { Baby, Check } from "lucide-react";
import { Crotal, IconoSexo } from "./Crotal";
import { Buscador, Fichas, Insignia, Segmentado, Tarjeta, Vacio } from "./ui";
import { coincideCrotal, normalizarCrotal } from "@/lib/crotal";
import type { CriaEnFinca } from "@/lib/datos";
import { edadTexto, fmtFecha } from "@/lib/fechas";
import { cn, plural } from "@/lib/formato";

type Sexo = "TODOS" | "MACHO" | "HEMBRA";

/** Lista de crías en finca para marcar varias, con filtros por año, sexo y crotal. */
export function SelectorCrias({
  crias,
  seleccion,
  onCambio,
  error,
  marcas,
}: {
  crias: CriaEnFinca[];
  seleccion: Set<number>;
  /** Admite una función, como setState, para no perder marcas hechas muy seguidas. */
  onCambio: Dispatch<SetStateAction<Set<number>>>;
  error?: string | null;
  /** Etiqueta roja por cría (p. ej. "En supresión"). */
  marcas?: Map<number, string>;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [sexo, setSexo] = useState<Sexo>("TODOS");
  const [anio, setAnio] = useState("TODOS");

  const anios = useMemo(() => [...new Set(crias.map((c) => c.fecha_nacimiento?.slice(0, 4)).filter(Boolean))].sort(), [crias]);
  // Si el año filtrado se queda sin crías (p. ej. tras darles salida), se vuelve a mostrar todo
  const anioActivo = anios.includes(anio) ? anio : "TODOS";

  const base = useMemo(() => {
    const q = normalizarCrotal(busqueda);
    return crias.filter(
      (c) => (sexo === "TODOS" || c.sexo?.toUpperCase() === sexo) && (!q || coincideCrotal(c.crotal_nacimiento, q) || coincideCrotal(c.crotalMadre, q)),
    );
  }, [crias, busqueda, sexo]);
  const visibles = useMemo(() => base.filter((c) => anioActivo === "TODOS" || c.fecha_nacimiento?.startsWith(anioActivo)), [base, anioActivo]);
  const faltanPorMarcar = visibles.filter((c) => !seleccion.has(c.id)).length;

  const alternar = (id: number) =>
    onCambio((previa) => {
      const nueva = new Set(previa);
      if (!nueva.delete(id)) nueva.add(id);
      return nueva;
    });

  return (
    <div className="space-y-3">
      <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Crotal de la cría o de la madre" />
      {anios.length > 1 && (
        <Fichas
          etiqueta="Año de nacimiento"
          valor={anioActivo}
          onCambio={setAnio}
          opciones={[
            { valor: "TODOS", etiqueta: "Todos", cuenta: base.length },
            ...anios.map((a) => ({ valor: a, etiqueta: a, cuenta: base.filter((c) => c.fecha_nacimiento?.startsWith(a)).length })),
          ]}
        />
      )}
      <Segmentado
        etiqueta="Sexo"
        valor={sexo}
        onCambio={setSexo}
        opciones={[
          { valor: "TODOS", etiqueta: "Todas" },
          { valor: "MACHO", etiqueta: <><IconoSexo sexo="Macho" /> Machos</> },
          { valor: "HEMBRA", etiqueta: <><IconoSexo sexo="Hembra" /> Hembras</> },
        ]}
      />
      <div className="flex min-h-6 items-center justify-between gap-3 px-1 text-sm">
        <p className="text-gray-600">
          {visibles.length} en la lista{seleccion.size > 0 && <strong className="font-semibold text-gray-900"> · {plural(seleccion.size, "marcada")}</strong>}
        </p>
        <div className="flex shrink-0 gap-3 whitespace-nowrap font-medium">
          {faltanPorMarcar > 0 && (
            <button type="button" className="text-emerald-700 hover:underline" onClick={() => onCambio((previa) => new Set([...previa, ...visibles.map((c) => c.id)]))}>
              Marcar las {visibles.length}
            </button>
          )}
          {seleccion.size > 0 && (
            <button type="button" className="text-gray-600 hover:underline" onClick={() => onCambio(new Set())}>
              Desmarcar
            </button>
          )}
        </div>
      </div>
      {error && (
        <p className="px-1 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
      {visibles.length === 0 ? (
        <Vacio icono={<Baby className="size-10" />} titulo="No hay crías en finca con estos filtros" />
      ) : (
        <Tarjeta className="divide-y divide-gray-100 overflow-hidden">
          {visibles.map((c) => {
            const marcada = seleccion.has(c.id);
            return (
              <button
                key={c.id}
                type="button"
                role="checkbox"
                aria-checked={marcada}
                onClick={() => alternar(c.id)}
                className={cn("flex w-full items-center gap-3 px-4 py-3 text-left", marcada ? "bg-emerald-50" : "hover:bg-gray-50")}
              >
                <span className={cn("grid size-6 shrink-0 place-items-center rounded-md border-2", marcada ? "border-emerald-700 bg-emerald-700 text-white" : "border-gray-300 bg-white")}>
                  {marcada && <Check className="size-4" />}
                </span>
                <IconoSexo sexo={c.sexo} />
                <span className="min-w-0 flex-1">
                  <Crotal valor={c.crotal_nacimiento} tam="sm" />
                  <span className="block text-sm text-gray-500">
                    {fmtFecha(c.fecha_nacimiento)} · {edadTexto(c.fecha_nacimiento)} · de …{c.crotalMadre.slice(-5)}
                  </span>
                </span>
                {marcas?.has(c.id) && <Insignia tono="rojo">{marcas.get(c.id)}</Insignia>}
              </button>
            );
          })}
        </Tarjeta>
      )}
    </div>
  );
}
