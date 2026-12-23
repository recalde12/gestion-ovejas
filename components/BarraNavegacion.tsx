"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Baby, Euro, House, Milk, Pill, Plus, Syringe, Tag, UserPlus } from "lucide-react";
import { Hoja } from "./interactivos";
import { IconoOveja } from "./iconos";
import { cn } from "@/lib/formato";

const PESTANAS = [
  { href: "/", etiqueta: "Inicio", Icono: House },
  { href: "/madres", etiqueta: "Madres", Icono: IconoOveja },
  { href: "/crias", etiqueta: "Crías", Icono: Baby },
  { href: "/incidencias", etiqueta: "Sanidad", Icono: Syringe },
  { href: "/ventas", etiqueta: "Ventas", Icono: Euro },
];

const ACCIONES = [
  { href: "/partos/nuevo", titulo: "Registrar parto", texto: "Nacimientos de una madre", Icono: Baby, color: "bg-emerald-50 text-emerald-700" },
  { href: "/incidencias/nueva", titulo: "Nueva incidencia", texto: "Esponjas, vacunas, bajas…", Icono: Syringe, color: "bg-blue-50 text-blue-700" },
  { href: "/tratamientos/nuevo", titulo: "Tratamiento", texto: "Medicamento y días de supresión", Icono: Pill, color: "bg-red-50 text-red-700" },
  { href: "/leche?nueva=1", titulo: "Recogida de leche", texto: "Litros que se lleva el camión", Icono: Milk, color: "bg-sky-50 text-sky-700" },
  { href: "/ventas/nueva", titulo: "Vender corderos", texto: "Venta de un lote a un cliente", Icono: Tag, color: "bg-amber-50 text-amber-700" },
  { href: "/madres/nueva", titulo: "Nueva madre", texto: "Alta de una oveja comprada o fundadora", Icono: UserPlus, color: "bg-violet-50 text-violet-700" },
];

/** El botón "+" solo sale en el inicio y en las listas (en fichas y formularios taparía los botones). */
const CON_BOTON = ["/", "/madres", "/crias", "/incidencias", "/ventas"];

export function BarraNavegacion() {
  const ruta = usePathname();
  const [menu, setMenu] = useState(false);
  if (ruta.startsWith("/login")) return null;

  const activa = (href: string) => (href === "/" ? ruta === "/" : ruta === href || ruta.startsWith(`${href}/`) || (href === "/incidencias" && ruta.startsWith("/tratamientos")));

  return (
    <>
      {CON_BOTON.includes(ruta) && (
        <button
          type="button"
          onClick={() => setMenu(true)}
          aria-label="Registrar algo nuevo"
          className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-40 grid size-14 place-items-center rounded-full bg-emerald-700 text-white shadow-lg shadow-emerald-900/25 transition-transform hover:bg-emerald-800 active:scale-95 sm:right-[max(1rem,calc(50%-20rem))]"
        >
          <Plus className="size-7" />
        </button>
      )}

      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
      >
        <ul className="mx-auto grid h-16 max-w-2xl grid-cols-5">
          {PESTANAS.map(({ href, etiqueta, Icono }) => {
            const on = activa(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
                    on ? "text-emerald-700" : "text-gray-500 hover:text-gray-800",
                  )}
                >
                  <span className={cn("grid h-7 w-12 place-items-center rounded-full", on && "bg-emerald-50")}>
                    <Icono className="size-5" />
                  </span>
                  {etiqueta}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <Hoja abierta={menu} onCerrar={() => setMenu(false)} titulo="Registrar">
        <ul className="space-y-2">
          {ACCIONES.map(({ href, titulo, texto, Icono, color }) => (
            <li key={href}>
              <Link
                href={href}
                onClick={() => setMenu(false)}
                className="flex items-center gap-3 rounded-2xl border border-gray-200 p-3 hover:bg-gray-50 active:bg-gray-100"
              >
                <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", color)}>
                  <Icono className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-gray-900">{titulo}</span>
                  <span className="block text-sm text-gray-500">{texto}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Hoja>
    </>
  );
}
