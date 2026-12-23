import type { Metadata } from "next";
import { NuevoTratamiento } from "./NuevoTratamiento";

export const metadata: Metadata = { title: "Nuevo tratamiento" };

export default async function PaginaNuevoTratamiento({ searchParams }: { searchParams: Promise<{ madre?: string; cria?: string }> }) {
  const { madre, cria } = await searchParams;
  return <NuevoTratamiento madreInicial={madre ? Number(madre) : undefined} criaInicial={cria ? Number(cria) : undefined} />;
}
