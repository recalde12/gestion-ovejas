// Componentes de interfaz sin estado: valen tanto en servidor como en cliente.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ChevronLeft, ChevronRight, LoaderCircle, Search, X } from "lucide-react";
import type { Tono } from "@/lib/config";
import { cn } from "@/lib/formato";

/* ---------- Estructura ---------- */

export function Encabezado({
  titulo,
  subtitulo,
  atras,
  acciones,
}: {
  titulo: ReactNode;
  subtitulo?: ReactNode;
  atras?: string;
  acciones?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-gray-200/70 bg-stone-50/90 backdrop-blur-md">
      <div className="flex min-h-14 items-center gap-2 px-4 py-2">
        {atras && (
          <Link
            href={atras}
            aria-label="Volver"
            className="-ml-2 grid size-10 shrink-0 place-items-center rounded-full text-gray-700 hover:bg-gray-200/60"
          >
            <ChevronLeft className="size-6" />
          </Link>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold leading-tight text-gray-900">{titulo}</h1>
          {subtitulo && <p className="truncate text-xs text-gray-500">{subtitulo}</p>}
        </div>
        {acciones && <div className="flex shrink-0 items-center gap-1">{acciones}</div>}
      </div>
    </header>
  );
}

export function Contenido({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("space-y-5 px-4 pt-4", className)}>{children}</div>;
}

export function Seccion({
  titulo,
  accion,
  children,
  className,
}: {
  titulo?: ReactNode;
  accion?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("space-y-2", className)}>
      {(titulo || accion) && (
        <div className="flex items-center justify-between gap-2 px-1">
          {titulo && <h2 className="text-sm font-semibold text-gray-700">{titulo}</h2>}
          {accion}
        </div>
      )}
      {children}
    </section>
  );
}

export function Tarjeta({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-2xl border border-gray-200 bg-white", className)} {...props} />;
}

/** Contenedor de filas separadas por líneas. */
export function Lista({ children, className }: { children: ReactNode; className?: string }) {
  return <Tarjeta className={cn("divide-y divide-gray-100 overflow-hidden", className)}>{children}</Tarjeta>;
}

export function FilaLista({
  href,
  children,
  className,
  onClick,
}: {
  href?: string;
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const clase = cn(
    "flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-gray-50 active:bg-gray-100",
    className,
  );
  const contenido = (
    <>
      <div className="min-w-0 flex-1">{children}</div>
      <ChevronRight className="size-5 shrink-0 text-gray-300" aria-hidden />
    </>
  );
  if (href)
    return (
      <Link href={href} className={clase}>
        {contenido}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} className={clase}>
      {contenido}
    </button>
  );
}

/* ---------- Etiquetas y datos ---------- */

const TONOS_INSIGNIA: Record<Tono, string> = {
  verde: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  gris: "bg-gray-100 text-gray-700 ring-gray-500/20",
  rojo: "bg-red-50 text-red-700 ring-red-600/20",
  violeta: "bg-violet-50 text-violet-700 ring-violet-600/20",
  ambar: "bg-amber-50 text-amber-800 ring-amber-600/25",
  azul: "bg-blue-50 text-blue-700 ring-blue-600/20",
  cielo: "bg-sky-50 text-sky-700 ring-sky-600/20",
};

export function Insignia({ tono = "gris", children, className }: { tono?: Tono; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        TONOS_INSIGNIA[tono],
        className,
      )}
    >
      {children}
    </span>
  );
}

const TONOS_DATO: Record<Tono, string> = {
  verde: "text-emerald-700",
  gris: "text-gray-900",
  rojo: "text-red-700",
  violeta: "text-violet-700",
  ambar: "text-amber-700",
  azul: "text-blue-700",
  cielo: "text-sky-700",
};

/** Cifra destacada (KPI). */
export function Dato({
  etiqueta,
  valor,
  detalle,
  tono = "gris",
  href,
  icono,
}: {
  etiqueta: ReactNode;
  valor: ReactNode;
  detalle?: ReactNode;
  tono?: Tono;
  href?: string;
  icono?: ReactNode;
}) {
  const cuerpo = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-gray-600">{etiqueta}</p>
        {icono && <span className="text-gray-400">{icono}</span>}
      </div>
      <p className={cn("mt-1 text-3xl font-bold tabular-nums tracking-tight", TONOS_DATO[tono])}>{valor}</p>
      {detalle && <p className="mt-0.5 text-xs text-gray-500">{detalle}</p>}
    </>
  );
  const clase = "block rounded-2xl border border-gray-200 bg-white p-4";
  return href ? (
    <Link href={href} className={cn(clase, "transition-colors hover:border-gray-300 active:bg-gray-50")}>
      {cuerpo}
    </Link>
  ) : (
    <div className={clase}>{cuerpo}</div>
  );
}

/** Pareja etiqueta / valor pequeña para fichas. */
export function Detalle({ etiqueta, children }: { etiqueta: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-gray-500">{etiqueta}</p>
      <p className="truncate text-sm font-medium text-gray-900">{children}</p>
    </div>
  );
}

/* ---------- Botones ---------- */

type Variante = "primario" | "secundario" | "peligro" | "fantasma";
type Tamano = "sm" | "md" | "lg";

const VARIANTES: Record<Variante, string> = {
  primario: "bg-emerald-700 text-white hover:bg-emerald-800 active:bg-emerald-900 shadow-sm",
  secundario: "bg-white text-gray-800 border border-gray-300 hover:bg-gray-50 active:bg-gray-100",
  peligro: "bg-red-600 text-white hover:bg-red-700 active:bg-red-800 shadow-sm",
  fantasma: "text-gray-700 hover:bg-gray-200/60 active:bg-gray-200",
};

const TAMANOS: Record<Tamano, string> = {
  sm: "h-9 px-3 text-sm gap-1.5 rounded-lg",
  md: "h-11 px-4 text-sm gap-2 rounded-xl",
  lg: "h-14 px-5 text-base gap-2 rounded-2xl",
};

export function claseBoton(variante: Variante = "primario", tam: Tamano = "md", className?: string) {
  return cn(
    "inline-flex select-none items-center justify-center font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50",
    VARIANTES[variante],
    TAMANOS[tam],
    className,
  );
}

export function Boton({
  variante = "primario",
  tam = "md",
  cargando = false,
  icono,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variante?: Variante; tam?: Tamano; cargando?: boolean; icono?: ReactNode }) {
  return (
    <button type={type} disabled={disabled || cargando} className={claseBoton(variante, tam, className)} {...props}>
      {cargando ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : icono}
      {children}
    </button>
  );
}

export function BotonEnlace({
  href,
  variante = "primario",
  tam = "md",
  icono,
  className,
  children,
}: {
  href: string;
  variante?: Variante;
  tam?: Tamano;
  icono?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Link href={href} className={claseBoton(variante, tam, className)}>
      {icono}
      {children}
    </Link>
  );
}

/* ---------- Formularios ---------- */

export const claseInput =
  "w-full rounded-xl border border-gray-300 bg-white px-3.5 py-3 text-base text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-600/15 disabled:bg-gray-50 disabled:text-gray-500 aria-[invalid=true]:border-red-500";

export function Campo({
  etiqueta,
  error,
  ayuda,
  htmlFor,
  children,
  className,
}: {
  etiqueta: ReactNode;
  error?: string | null;
  ayuda?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-gray-700">
        {etiqueta}
      </label>
      {children}
      {error ? (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : (
        ayuda && <p className="text-xs text-gray-500">{ayuda}</p>
      )}
    </div>
  );
}

export function Buscador({
  valor,
  onCambio,
  placeholder = "Buscar…",
  autoFocus,
}: {
  valor: string;
  onCambio: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-gray-400" aria-hidden />
      <input
        type="search"
        inputMode="search"
        autoFocus={autoFocus}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(claseInput, "pl-11 pr-11 [&::-webkit-search-cancel-button]:hidden")}
      />
      {valor && (
        <button
          type="button"
          onClick={() => onCambio("")}
          aria-label="Borrar búsqueda"
          className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-gray-400 hover:bg-gray-100"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

/** Filtros en forma de fichas con scroll horizontal. */
export function Fichas<T extends string>({
  opciones,
  valor,
  onCambio,
  etiqueta,
}: {
  opciones: { valor: T; etiqueta: ReactNode; cuenta?: number }[];
  valor: T;
  onCambio: (v: T) => void;
  etiqueta?: string;
}) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="group" aria-label={etiqueta}>
      {opciones.map((o) => {
        const activo = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            aria-pressed={activo}
            onClick={() => onCambio(o.valor)}
            className={cn(
              "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors",
              activo
                ? "border-emerald-700 bg-emerald-700 text-white"
                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50",
            )}
          >
            {o.etiqueta}
            {o.cuenta !== undefined && (
              <span className={cn("tabular-nums", activo ? "text-emerald-100" : "text-gray-400")}>{o.cuenta}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Selector de 2-4 opciones a todo el ancho. */
export function Segmentado<T extends string>({
  opciones,
  valor,
  onCambio,
  etiqueta,
}: {
  opciones: { valor: T; etiqueta: ReactNode }[];
  valor: T;
  onCambio: (v: T) => void;
  etiqueta?: string;
}) {
  return (
    <div
      className="grid gap-1 rounded-xl bg-gray-200/70 p-1"
      style={{ gridTemplateColumns: `repeat(${opciones.length}, minmax(0, 1fr))` }}
      role="group"
      aria-label={etiqueta}
    >
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={o.valor === valor}
          onClick={() => onCambio(o.valor)}
          className={cn(
            "flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-1.5 text-sm font-medium transition-colors",
            o.valor === valor ? "bg-white text-gray-900 shadow-sm" : "text-gray-600 hover:text-gray-900",
          )}
        >
          {o.etiqueta}
        </button>
      ))}
    </div>
  );
}

/* ---------- Estados ---------- */

export function Vacio({ icono, titulo, texto, accion }: { icono?: ReactNode; titulo: string; texto?: string; accion?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
      {icono && <div className="mb-3 text-gray-300">{icono}</div>}
      <p className="font-medium text-gray-900">{titulo}</p>
      {texto && <p className="mt-1 max-w-xs text-sm text-gray-500">{texto}</p>}
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  );
}

export function Esqueleto({ filas = 6 }: { filas?: number }) {
  return (
    <div className="space-y-5 px-4 pt-4" aria-busy="true" aria-label="Cargando">
      <div className="h-12 animate-pulse rounded-xl bg-gray-200/70" />
      <Tarjeta className="divide-y divide-gray-100">
        {Array.from({ length: filas }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-4">
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/5 animate-pulse rounded bg-gray-200" />
              <div className="h-3 w-3/5 animate-pulse rounded bg-gray-100" />
            </div>
            <div className="h-5 w-14 animate-pulse rounded-full bg-gray-100" />
          </div>
        ))}
      </Tarjeta>
    </div>
  );
}

const TONOS_AVISO: Record<Tono, string> = {
  verde: "border-emerald-200 bg-emerald-50 text-emerald-900",
  gris: "border-gray-200 bg-gray-50 text-gray-800",
  rojo: "border-red-200 bg-red-50 text-red-900",
  violeta: "border-violet-200 bg-violet-50 text-violet-900",
  ambar: "border-amber-200 bg-amber-50 text-amber-900",
  azul: "border-blue-200 bg-blue-50 text-blue-900",
  cielo: "border-sky-200 bg-sky-50 text-sky-900",
};

export function Aviso({
  tono = "ambar",
  icono,
  titulo,
  children,
  className,
}: {
  tono?: Tono;
  icono?: ReactNode;
  titulo?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex gap-3 rounded-xl border p-3.5 text-sm", TONOS_AVISO[tono], className)}>
      {icono && <span className="mt-0.5 shrink-0">{icono}</span>}
      <div className="min-w-0 space-y-0.5">
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}

export function ErrorCarga({ mensaje, onReintentar }: { mensaje: string; onReintentar?: () => void }) {
  return (
    <div className="px-4 pt-6">
      <Aviso tono="rojo" titulo="No se pudieron cargar los datos">
        <p>{mensaje}</p>
        {onReintentar && (
          <button type="button" onClick={onReintentar} className="mt-2 font-semibold underline">
            Reintentar
          </button>
        )}
      </Aviso>
    </div>
  );
}
