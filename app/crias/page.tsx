import { CensoCrias, type FiltroDestino } from "./CensoCrias";

const VALIDOS: FiltroDestino[] = ["TODAS", "FINCA", "Venta", "Recria", "Regalo", "Baja", "Salida"];

export default async function PaginaCrias({ searchParams }: { searchParams: Promise<{ destino?: string }> }) {
  const { destino } = await searchParams;
  const inicial = VALIDOS.find((v) => v.toLowerCase() === destino?.toLowerCase());
  return <CensoCrias destinoInicial={inicial} />;
}
