import type { Metadata } from "next";
import { HistorialIncidencias } from "./HistorialIncidencias";

export const metadata: Metadata = { title: "Sanidad" };

export default async function PaginaIncidencias({ searchParams }: { searchParams: Promise<{ madre?: string; editar?: string }> }) {
  const { madre, editar } = await searchParams;
  return <HistorialIncidencias busquedaInicial={madre} editarInicial={editar ? Number(editar) : undefined} />;
}
