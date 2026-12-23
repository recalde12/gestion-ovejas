import type { Metadata } from "next";
import { CalendarioPartos, type VistaCalendario } from "./CalendarioPartos";

export const metadata: Metadata = { title: "Partos previstos" };

const VISTAS: VistaCalendario[] = ["fecha", "historial", "lotes"];

export default async function PaginaCalendario({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  const { vista } = await searchParams;
  return <CalendarioPartos vistaInicial={VISTAS.find((v) => v === vista)} />;
}
