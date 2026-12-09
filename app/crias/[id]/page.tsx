import { FichaCria } from "./FichaCria";

export default async function PaginaCria({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FichaCria id={Number(id)} />;
}
