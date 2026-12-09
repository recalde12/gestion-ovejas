import type { Metadata } from "next";
import { FormParto } from "./FormParto";

export const metadata: Metadata = { title: "Registrar parto" };

export default async function PaginaParto({ searchParams }: { searchParams: Promise<{ madre?: string }> }) {
  const { madre } = await searchParams;
  return <FormParto madreInicial={madre ? Number(madre) : undefined} />;
}
