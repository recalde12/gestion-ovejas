import { FichaMadre } from "./FichaMadre";

export default async function PaginaMadre({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FichaMadre id={Number(id)} />;
}
