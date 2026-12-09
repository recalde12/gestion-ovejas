import type { Metadata } from "next";
import { FormIncidencia } from "./FormIncidencia";

export const metadata: Metadata = { title: "Nueva incidencia" };

export default async function PaginaNuevaIncidencia({ searchParams }: { searchParams: Promise<{ madre?: string; tipo?: string }> }) {
  const { madre, tipo } = await searchParams;
  return <FormIncidencia madreInicial={madre ? Number(madre) : undefined} tipoInicial={tipo?.toUpperCase()} />;
}
