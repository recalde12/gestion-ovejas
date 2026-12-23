import Link from "next/link";
import { Baby, CalendarDays, ChartColumn, ChevronRight, ClipboardList, Milk, Pill, Syringe, Tag, TriangleAlert, Trophy } from "lucide-react";
import { BotonSalir } from "@/components/BotonSalir";
import { IconoOveja } from "@/components/iconos";
import { Aviso, Contenido, Dato, Encabezado, Lista, Seccion } from "@/components/ui";
import { DIAS_CRIA_PENDIENTE, EDAD_DESVIEJE } from "@/lib/config";
import { traerCrias, traerIncidencias, traerMadres } from "@/lib/datos";
import { estadisticasAnio } from "@/lib/estadisticas";
import { diasEntre, edadAnios, fmtFecha, hoyISO, nombreMes, sumarDias } from "@/lib/fechas";
import { cn, eur, num, plural } from "@/lib/formato";
import { campanasConLeche, resumirCampana, traerRecogidas } from "@/lib/leche";
import { calendarioPartos } from "@/lib/reproduccion";
import { detectarProblemas } from "@/lib/revision";
import { dbServidor } from "@/lib/supabase/server";
import { animalesEnSupresion, traerTratamientos } from "@/lib/tratamientos";

export const dynamic = "force-dynamic";

export default async function Inicio() {
  const sb = await dbServidor();
  // madres con "*" para recoger cria_origen_id solo si ya se aplicó 01_esquema_mejoras.sql
  const [madres, crias, incidencias, recogidas, tratamientos] = await Promise.all([
    traerMadres(sb, "*"),
    traerCrias(sb, "id, crotal_nacimiento, fecha_nacimiento, destino, precio_venta, fecha_venta, id_madre_vinculada, sexo"),
    traerIncidencias(sb, "id, fecha_incidencia, id_madre_vinculada, tipo_incidencia"),
    traerRecogidas(sb),
    traerTratamientos(sb),
  ]);
  const leche = resumirCampana(recogidas, crias, campanasConLeche(recogidas)[0] ?? "");

  const hoy = hoyISO();
  const anio = hoy.slice(0, 4);
  const activas = madres.filter((m) => m.estado === "Activa");
  const enFinca = crias.filter((c) => !c.destino);
  const pendientes = enFinca.filter((c) => c.fecha_nacimiento && diasEntre(c.fecha_nacimiento, hoy) > DIAS_CRIA_PENDIENTE);
  const desvieje = activas.filter((m) => (edadAnios(m.fecha_nacimiento, hoy) ?? 0) >= EDAD_DESVIEJE);
  const ventasAnio = crias.filter((c) => c.precio_venta != null && c.fecha_venta?.startsWith(anio));
  const ingresosAnio = ventasAnio.reduce((s, c) => s + (Number(c.precio_venta) || 0), 0);
  const est = estadisticasAnio(crias, anio);
  const problemas = detectarProblemas(madres, crias, incidencias, hoy);

  // Partos: las que ya están en fechas o entran en las próximas 2 semanas, y las orientativas de los próximos 30 días
  const partos = calendarioPartos(madres, crias, incidencias, hoy);
  const aPunto = partos.previsiones.filter((p) => p.desde <= sumarDias(hoy, 14));
  const porHistorial = partos.porHistorial.filter((p) => p.probable <= sumarDias(hoy, 30));
  const siguiente = partos.previsiones[0];

  // Nacimientos por mes del año en curso
  const porMes = Array.from({ length: 12 }, (_, i) => {
    const mes = `${anio}-${String(i + 1).padStart(2, "0")}`;
    return crias.filter((c) => c.fecha_nacimiento?.startsWith(mes)).length;
  });
  const maxMes = Math.max(1, ...porMes);
  const mesActual = Number(hoy.slice(5, 7));

  const fechaTexto = new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" });
  const fechaLarga = fechaTexto.charAt(0).toUpperCase() + fechaTexto.slice(1);

  const supresion = animalesEnSupresion(tratamientos, activas, hoy);
  const sinLeche = [...supresion.madres.values()].filter((s) => s.leche).length;
  const enFincaIds = new Set(enFinca.map((c) => c.id));
  const sinCarne = [...supresion.madres.values()].filter((s) => s.carne).length + [...supresion.crias].filter(([id, s]) => s.carne && enFincaIds.has(id)).length;

  const avisos = [
    (sinLeche > 0 || sinCarne > 0) && {
      href: "/tratamientos",
      icono: <Pill className="size-5" />,
      texto: sinLeche > 0 ? `${plural(sinLeche, "oveja")} con la leche en supresión` : `${plural(sinCarne, "animal", "animales")} en supresión`,
      detalle: sinLeche > 0 ? "Su leche no puede ir al tanque" : "No pueden ir a matadero todavía",
      tono: "text-red-700 bg-red-50",
    },
    aPunto.length > 0 && {
      href: "/calendario?vista=fecha",
      icono: <CalendarDays className="size-5" />,
      texto: `${plural(aPunto.length, "oveja")} a punto de parir`,
      detalle: `La primera, hacia el ${fmtFecha(aPunto[0].probable)}`,
      tono: "text-emerald-700 bg-emerald-50",
    },
    porHistorial.length > 0 && {
      href: "/calendario?vista=historial",
      icono: <CalendarDays className="size-5" />,
      texto: `${plural(porHistorial.length, "oveja")} ${porHistorial.length === 1 ? "suele" : "suelen"} parir por estas fechas`,
      detalle: "Orientativo, según su último parto",
      tono: "text-emerald-700 bg-emerald-50",
    },
    pendientes.length > 0 && {
      href: "/crias/salida",
      icono: <Baby className="size-5" />,
      texto: `${pendientes.length} crías en finca con más de ${DIAS_CRIA_PENDIENTE} días`,
      detalle: "Dales salida por grupos: venta, recría, baja…",
      tono: "text-sky-700 bg-sky-50",
    },
    desvieje.length > 0 && {
      href: "/rendimiento?vista=alertas",
      icono: <TriangleAlert className="size-5" />,
      texto: `${desvieje.length} madres con ${EDAD_DESVIEJE} años o más`,
      detalle: "Candidatas a desvieje",
      tono: "text-red-700 bg-red-50",
    },
    problemas.length > 0 && {
      href: "/revisar",
      icono: <ClipboardList className="size-5" />,
      texto: `${problemas.length} datos para revisar`,
      detalle: "Crotales raros, fechas imposibles, duplicados…",
      tono: "text-amber-700 bg-amber-50",
    },
  ].filter(Boolean) as { href: string; icono: React.ReactNode; texto: string; detalle: string; tono: string }[];

  return (
    <>
      <Encabezado titulo="Ganadería Control" subtitulo={fechaLarga} acciones={<BotonSalir />} />
      <Contenido>
        <div className="grid grid-cols-2 gap-3">
          <Dato
            etiqueta="Madres activas"
            valor={num(activas.length)}
            detalle={`${num(madres.length)} en el histórico`}
            tono="verde"
            href="/madres"
            icono={<IconoOveja className="size-5" />}
          />
          <Dato
            etiqueta="Crías en finca"
            valor={num(enFinca.length)}
            detalle={pendientes.length ? `${pendientes.length} pendientes de gestionar` : "Todas al día"}
            tono="cielo"
            href="/crias?destino=FINCA"
            icono={<Baby className="size-5" />}
          />
          <Dato
            etiqueta={`Ventas ${anio}`}
            valor={eur(ingresosAnio, 0)}
            detalle={`${num(ventasAnio.length)} animales vendidos`}
            href="/ventas"
            icono={<Tag className="size-5" />}
          />
          <Dato
            etiqueta={`Nacidos ${anio}`}
            valor={num(est.nacidos)}
            detalle={est.partos ? `${num(est.partos)} partos · ${est.prolificidad.toFixed(2).replace(".", ",")} crías/parto` : "Sin partos este año"}
            icono={<ChartColumn className="size-5" />}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Link
            href="/partos/nuevo"
            className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-700 font-semibold text-white shadow-sm hover:bg-emerald-800 active:bg-emerald-900"
          >
            <Baby className="size-5" /> Registrar parto
          </Link>
          <Link
            href="/incidencias/nueva"
            className="flex h-14 items-center justify-center gap-2 rounded-2xl border border-gray-300 bg-white font-semibold text-gray-800 hover:bg-gray-50 active:bg-gray-100"
          >
            <Syringe className="size-5" /> Incidencia
          </Link>
        </div>

        {avisos.length > 0 ? (
          <Seccion titulo="Para hoy">
            <Lista>
              {avisos.map((a) => (
                <Link key={a.href} href={a.href} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 active:bg-gray-100">
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", a.tono)}>{a.icono}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-gray-900">{a.texto}</span>
                    <span className="block text-sm text-gray-500">{a.detalle}</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-gray-300" />
                </Link>
              ))}
            </Lista>
          </Seccion>
        ) : (
          <Aviso tono="verde">Todo al día: no hay avisos pendientes.</Aviso>
        )}

        <Seccion titulo={`Nacimientos por mes · ${anio}`}>
          <div className="rounded-2xl border border-gray-200 bg-white p-4">
            <div className="flex h-32 items-end gap-1.5" role="img" aria-label={`Nacimientos por mes en ${anio}`}>
              {porMes.map((n, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-[11px] tabular-nums text-gray-500">{n || ""}</span>
                  <div
                    className={cn("w-full rounded-t-md", i + 1 === mesActual ? "bg-emerald-600" : "bg-emerald-200")}
                    style={{ height: `${(n / maxMes) * 100}%`, minHeight: n ? 4 : 2 }}
                    title={`${nombreMes(i + 1)}: ${n}`}
                  />
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex gap-1.5">
              {porMes.map((_, i) => (
                <span key={i} className="flex-1 text-center text-[11px] text-gray-500">
                  {nombreMes(i + 1, true).charAt(0).toUpperCase()}
                </span>
              ))}
            </div>
          </div>
        </Seccion>

        <Seccion titulo="Análisis">
          <Lista>
            <Link href="/leche" className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50">
              <span className="grid size-10 place-items-center rounded-xl bg-sky-50 text-sky-700">
                <Milk className="size-5" />
              </span>
              <span className="flex-1">
                <span className="block font-medium">Leche</span>
                <span className="block text-sm text-gray-500">
                  {leche ? `${num(leche.total)} litros en la campaña ${leche.campana}` : "Apunta los litros de cada recogida"}
                </span>
              </span>
              <ChevronRight className="size-5 text-gray-300" />
            </Link>
            <Link href="/calendario?vista=fecha" className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50">
              <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                <CalendarDays className="size-5" />
              </span>
              <span className="flex-1">
                <span className="block font-medium">Partos previstos</span>
                <span className="block text-sm text-gray-500">
                  {siguiente ? `${plural(partos.previsiones.length, "oveja")}, desde el ${fmtFecha(siguiente.desde)}` : "Apunta esponjas o cubriciones para calcularlos"}
                </span>
              </span>
              <ChevronRight className="size-5 text-gray-300" />
            </Link>
            <Link href="/rendimiento" className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50">
              <span className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-700">
                <Trophy className="size-5" />
              </span>
              <span className="flex-1">
                <span className="block font-medium">Ranking y desvieje</span>
                <span className="block text-sm text-gray-500">Qué madres rinden más y cuáles conviene retirar</span>
              </span>
              <ChevronRight className="size-5 text-gray-300" />
            </Link>
            <Link href="/revisar" className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50">
              <span className="grid size-10 place-items-center rounded-xl bg-gray-100 text-gray-700">
                <ClipboardList className="size-5" />
              </span>
              <span className="flex-1">
                <span className="block font-medium">Revisar datos</span>
                <span className="block text-sm text-gray-500">{problemas.length ? `${problemas.length} posibles errores` : "Sin errores detectados"}</span>
              </span>
              <ChevronRight className="size-5 text-gray-300" />
            </Link>
          </Lista>
        </Seccion>
      </Contenido>
    </>
  );
}
