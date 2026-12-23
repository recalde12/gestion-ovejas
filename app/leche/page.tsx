import type { Metadata } from "next";
import { Leche } from "./Leche";

export const metadata: Metadata = { title: "Leche" };

export default async function PaginaLeche({ searchParams }: { searchParams: Promise<{ nueva?: string }> }) {
  const { nueva } = await searchParams;
  return <Leche abrirNueva={!!nueva} />;
}
