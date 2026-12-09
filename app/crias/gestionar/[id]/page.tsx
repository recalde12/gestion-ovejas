import { redirect } from "next/navigation";

// Ruta antigua: ahora todo se gestiona desde la ficha de la cría.
export default async function GestionarCria({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/crias/${id}`);
}
