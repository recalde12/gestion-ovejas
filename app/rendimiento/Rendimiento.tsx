"use client";
import Link from "next/link";
import { useMemo } from "react";
import { ChevronRight, Trophy } from "lucide-react";
import { Crotal } from "@/components/Crotal";
import { Contenido, Encabezado, ErrorCarga, Esqueleto, Insignia, Lista, Segmentado, Vacio } from "@/components/ui";
import { EDAD_DESVIEJE, MESES_SIN_PARIR_AVISO, VALOR_RECRIA_EUROS } from "@/lib/config";
import { traerCrias, traerIncidencias, traerMadres } from "@/lib/datos";
import { alertasMadre, resumirMadres, type ResumenMadre } from "@/lib/estadisticas";
import { hoyISO } from "@/lib/fechas";
import { cn, eur } from "@/lib/formato";
import { useCarga, useEstadoSesion } from "@/lib/hooks";
import { db } from "@/lib/supabase/client";

type Vista = "TOP" | "ALERTA";

export function Rendimiento({ vistaInicial }: { vistaInicial?: Vista }) {
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const sb = db();
    const [madres, crias, incidencias] = await Promise.all([
      traerMadres(sb),
      traerCrias(sb, "id, id_madre_vinculada, fecha_nacimiento, destino, precio_venta, sexo, crotal_nacimiento"),
      traerIncidencias(sb, "id, id_madre_vinculada, tipo_incidencia, fecha_incidencia"),
    ]);
    const hoy = hoyISO();
    return resumirMadres(madres.filter((m) => m.estado === "Activa"), crias, incidencias, hoy).map((r) => ({ ...r, alertas: alertasMadre(r, hoy) }));
  });
  const [vista, setVista] = useEstadoSesion<Vista>("rend.vista", "TOP", vistaInicial);

  const top = useMemo(() => (datos ?? []).filter((r) => r.totalGenerado > 0).sort((a, b) => b.totalGenerado - a.totalGenerado), [datos]);
  const alertas = useMemo(
    () =>
      (datos ?? [])
        .filter((r) => r.alertas.length > 0)
        .sort((a, b) => b.alertas.length - a.alertas.length || (b.edad ?? 0) - (a.edad ?? 0)),
    [datos],
  );

  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />;
  const lista = vista === "TOP" ? top : alertas;

  return (
    <>
      <Encabezado titulo="Ranking y desvieje" subtitulo="Solo madres activas" atras="/" />
      {cargando ? (
        <Esqueleto filas={8} />
      ) : (
        <Contenido className="space-y-3">
          <Segmentado
            valor={vista}
            onCambio={setVista}
            opciones={[
              { valor: "TOP", etiqueta: `Las que más rinden` },
              { valor: "ALERTA", etiqueta: `Alertas (${alertas.length})` },
            ]}
          />
          <p className="px-1 text-xs text-gray-500">
            {vista === "TOP"
              ? `Valor generado = ventas de sus crías + ${VALOR_RECRIA_EUROS} € por cada cría que pasó a recría.`
              : `Edad ≥ ${EDAD_DESVIEJE - 1} años, más de 2 problemas de salud (no cuentan esponjas ni vacunas), crías muertas o más de ${MESES_SIN_PARIR_AVISO} meses sin parir.`}
          </p>

          {lista.length === 0 ? (
            <Vacio icono={<Trophy className="size-10" />} titulo={vista === "TOP" ? "Aún no hay ventas" : "Sin alertas"} texto={vista === "TOP" ? undefined : "Rebaño sano: ninguna madre cumple los criterios de desvieje."} />
          ) : (
            <Lista>
              {lista.map((r, i) => (
                <FilaRanking key={r.madre.id} r={r} puesto={vista === "TOP" ? i + 1 : undefined} />
              ))}
            </Lista>
          )}
        </Contenido>
      )}
    </>
  );
}

function FilaRanking({ r, puesto }: { r: ResumenMadre & { alertas: ReturnType<typeof alertasMadre> }; puesto?: number }) {
  return (
    <Link href={`/madres/${r.madre.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 active:bg-gray-100">
      {puesto !== undefined && (
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold tabular-nums",
            puesto === 1 ? "bg-amber-400 text-amber-950" : puesto === 2 ? "bg-gray-300 text-gray-800" : puesto === 3 ? "bg-orange-300 text-orange-950" : "bg-gray-100 text-gray-600",
          )}
        >
          {puesto}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <Crotal valor={r.madre.numero_crotal_adulto} tam="sm" />
        <p className="text-sm text-gray-500">
          {r.edad ?? "?"} años · {r.partos} partos · {r.crias.length} crías
          {r.supervivencia !== null && ` · ${r.supervivencia}% viven`}
        </p>
        {puesto === undefined && (
          <div className="mt-1 flex flex-wrap gap-1">
            {r.alertas.map((a) => (
              <Insignia key={a.texto} tono={a.tono}>
                {a.texto}
              </Insignia>
            ))}
          </div>
        )}
      </div>
      <div className="shrink-0 text-right">
        <p className="font-semibold tabular-nums text-emerald-700">{eur(r.totalGenerado, 0)}</p>
        {puesto !== undefined && <p className="text-xs text-gray-500">{r.vendidas} v · {r.recrias} r</p>}
      </div>
      <ChevronRight className="size-4 shrink-0 text-gray-300" />
    </Link>
  );
}
