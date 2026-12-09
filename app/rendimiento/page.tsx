import type { Metadata } from "next";
import { Rendimiento } from "./Rendimiento";

export const metadata: Metadata = { title: "Ranking y desvieje" };

export default async function PaginaRendimiento({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  const { vista } = await searchParams;
  return <Rendimiento vistaInicial={vista === "alertas" ? "ALERTA" : undefined} />;
}
