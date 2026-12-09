"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import { Boton } from "./ui";
import { cn } from "@/lib/formato";

/* ---------- Avisos flotantes (toasts) ---------- */

type TipoAviso = "ok" | "error" | "info";
type Avisar = (mensaje: string, tipo?: TipoAviso) => void;

const ContextoAvisos = createContext<Avisar>(() => {});

export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<{ id: number; mensaje: string; tipo: TipoAviso }[]>([]);
  const contador = useRef(0);

  const avisar = useCallback<Avisar>((mensaje, tipo = "ok") => {
    const id = ++contador.current;
    setAvisos((lista) => [...lista, { id, mensaje, tipo }]);
    setTimeout(() => setAvisos((lista) => lista.filter((a) => a.id !== id)), tipo === "error" ? 7000 : 3500);
  }, []);

  return (
    <ContextoAvisos.Provider value={avisar}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[70] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {avisos.map((a) => (
          <div
            key={a.id}
            role={a.tipo === "error" ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex w-full max-w-md items-start gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-lg ring-1",
              a.tipo === "ok" && "bg-gray-900 text-white ring-gray-900",
              a.tipo === "error" && "bg-red-600 text-white ring-red-700",
              a.tipo === "info" && "bg-white text-gray-900 ring-gray-200",
            )}
          >
            {a.tipo === "ok" && <CircleCheck className="mt-px size-4 shrink-0 text-emerald-400" />}
            {a.tipo === "error" && <CircleAlert className="mt-px size-4 shrink-0" />}
            {a.tipo === "info" && <Info className="mt-px size-4 shrink-0 text-blue-600" />}
            <span className="flex-1">{a.mensaje}</span>
            <button
              type="button"
              aria-label="Cerrar aviso"
              onClick={() => setAvisos((lista) => lista.filter((x) => x.id !== a.id))}
              className="-mr-1 opacity-70 hover:opacity-100"
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ContextoAvisos.Provider>
  );
}

export function useAvisos() {
  return useContext(ContextoAvisos);
}

/* ---------- Hoja (modal que sube desde abajo en el móvil) ---------- */

export function Hoja({
  abierta,
  onCerrar,
  titulo,
  children,
}: {
  abierta: boolean;
  onCerrar: () => void;
  titulo: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!abierta) return;
    const alPulsar = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", alPulsar);
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", alPulsar);
      document.body.style.overflow = previo;
    };
  }, [abierta, onCerrar]);

  if (!abierta) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-gray-900/40" onClick={onCerrar} />
      <div className="relative max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-white px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 shadow-xl sm:max-w-lg sm:rounded-3xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-gray-200 sm:hidden" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-gray-900">{titulo}</h2>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="grid size-9 place-items-center rounded-full text-gray-500 hover:bg-gray-100"
          >
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------- Botón que pide confirmación con un segundo toque ---------- */

export function BotonConfirmar({
  children,
  confirmar = "¿Seguro? Pulsa otra vez",
  onConfirmar,
  variante = "peligro",
  tam = "md",
  icono,
  cargando,
  className,
}: {
  children: ReactNode;
  confirmar?: string;
  onConfirmar: () => void;
  variante?: "peligro" | "primario" | "secundario";
  tam?: "sm" | "md" | "lg";
  icono?: ReactNode;
  cargando?: boolean;
  className?: string;
}) {
  const [armado, setArmado] = useState(false);
  useEffect(() => {
    if (!armado) return;
    const t = setTimeout(() => setArmado(false), 4000);
    return () => clearTimeout(t);
  }, [armado]);

  return (
    <Boton
      variante={armado ? "peligro" : variante === "peligro" ? "secundario" : variante}
      tam={tam}
      icono={icono}
      cargando={cargando}
      className={cn(!armado && variante === "peligro" && "text-red-700", className)}
      onClick={() => {
        if (armado) {
          setArmado(false);
          onConfirmar();
        } else setArmado(true);
      }}
    >
      {armado ? confirmar : children}
    </Boton>
  );
}
