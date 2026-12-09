import type { Metadata } from "next";
import { FormLogin } from "./FormLogin";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaLogin({ searchParams }: { searchParams: Promise<{ siguiente?: string }> }) {
  const { siguiente } = await searchParams;
  // Solo rutas internas, para que nadie pueda usar el login para redirigir fuera.
  const destino = siguiente && siguiente.startsWith("/") && !siguiente.startsWith("//") ? siguiente : "/";
  return <FormLogin destino={destino} />;
}
