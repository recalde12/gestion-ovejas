"use client";
import { useMemo, useState } from "react";
import { Aviso, Boton, Campo, claseInput } from "@/components/ui";
import { FECHA_MINIMA, diasEntre, fmtFecha, hoyISO, sumarDias, validarFecha } from "@/lib/fechas";
import { libreDesde, medicamentosConocidos, type Tratamiento } from "@/lib/tratamientos";

export type DatosTratamiento = Omit<Tratamiento, "id" | "id_madre" | "id_cria">;

/** Campos de un tratamiento. Al elegir un medicamento ya usado, se rellenan su dosis y sus plazos. */
export function CamposTratamiento({
  inicial,
  todos,
  conLeche,
  boton,
  guardando,
  onGuardar,
}: {
  inicial?: Tratamiento;
  todos: Tratamiento[];
  /** Las crías no se ordeñan: no se pregunta el plazo de leche. */
  conLeche: boolean;
  boton: string;
  guardando: boolean;
  onGuardar: (datos: DatosTratamiento) => void;
}) {
  const [medicamento, setMedicamento] = useState(inicial?.medicamento ?? "");
  const [motivo, setMotivo] = useState(inicial?.motivo ?? "");
  const [dosis, setDosis] = useState(inicial?.dosis ?? "");
  const [inicio, setInicio] = useState(inicial?.fecha_inicio.slice(0, 10) ?? hoyISO());
  const [duracion, setDuracion] = useState(inicial ? String(diasEntre(inicial.fecha_inicio, inicial.fecha_fin) + 1) : "1");
  const [carne, setCarne] = useState(inicial ? String(inicial.supresion_carne) : "");
  const [leche, setLeche] = useState(inicial ? String(inicial.supresion_leche) : "");
  const [observaciones, setObservaciones] = useState(inicial?.observaciones ?? "");
  const [errores, setErrores] = useState<Record<string, string | null>>({});

  const conocidos = useMemo(() => medicamentosConocidos(todos), [todos]);
  const conocido = conocidos.get(medicamento.trim().toLowerCase());

  const cambiarMedicamento = (valor: string) => {
    setMedicamento(valor);
    const t = conocidos.get(valor.trim().toLowerCase());
    if (!t || inicial) return;
    setDosis(t.dosis ?? "");
    setCarne(String(t.carne));
    setLeche(t.leche === null ? "" : String(t.leche));
    setDuracion(String(t.dias));
  };

  const entero = (v: string) => (/^\d{1,3}$/.test(v.trim()) ? Number(v) : null);
  const nDuracion = entero(duracion);
  const nCarne = entero(carne);
  const nLeche = conLeche ? entero(leche) : 0;
  const fechaMala = validarFecha(inicio, { min: FECHA_MINIMA });
  const fin = !fechaMala && nDuracion ? sumarDias(inicio, nDuracion - 1) : null;

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const err = {
      medicamento: medicamento.trim() ? null : "Pon el medicamento",
      inicio: fechaMala,
      duracion: nDuracion ? null : "Pon los días",
      carne: nCarne === null ? "Pon los días (0 si no tiene)" : null,
      leche: nLeche === null ? "Pon los días (0 si no tiene)" : null,
    };
    setErrores(err);
    if (Object.values(err).some(Boolean) || !fin || nCarne === null || nLeche === null) return;
    onGuardar({
      medicamento: conocido && !inicial ? conocido.medicamento : medicamento.trim(),
      motivo: motivo.trim() || null,
      dosis: dosis.trim() || null,
      fecha_inicio: inicio,
      fecha_fin: fin,
      supresion_carne: nCarne,
      supresion_leche: nLeche,
      observaciones: observaciones.trim() || null,
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-4">
      <Campo etiqueta="Medicamento" htmlFor="t-med" error={errores.medicamento} ayuda={conocido && !inicial ? "Ya lo has usado: he puesto los mismos plazos. Compruébalos." : undefined}>
        <input id="t-med" className={claseInput} list="t-medicamentos" value={medicamento} onChange={(e) => cambiarMedicamento(e.target.value)} placeholder="Nombre del envase" aria-invalid={!!errores.medicamento} />
        <datalist id="t-medicamentos">
          {[...conocidos.values()].map((t) => (
            <option key={t.medicamento.toLowerCase()} value={t.medicamento} />
          ))}
        </datalist>
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Primera dosis" htmlFor="t-ini" error={errores.inicio}>
          <input id="t-ini" type="date" className={claseInput} value={inicio} max={hoyISO()} onChange={(e) => setInicio(e.target.value)} aria-invalid={!!errores.inicio} />
        </Campo>
        <Campo etiqueta="Días de tratamiento" htmlFor="t-dur" error={errores.duracion}>
          <input id="t-dur" inputMode="numeric" className={claseInput} value={duracion} onChange={(e) => setDuracion(e.target.value)} aria-invalid={!!errores.duracion} />
        </Campo>
      </div>
      <div className={conLeche ? "grid grid-cols-2 gap-3" : ""}>
        <Campo etiqueta="Supresión carne (días)" htmlFor="t-carne" error={errores.carne}>
          <input id="t-carne" inputMode="numeric" className={claseInput} value={carne} onChange={(e) => setCarne(e.target.value)} placeholder="Ver prospecto" aria-invalid={!!errores.carne} />
        </Campo>
        {conLeche && (
          <Campo etiqueta="Supresión leche (días)" htmlFor="t-leche" error={errores.leche}>
            <input id="t-leche" inputMode="numeric" className={claseInput} value={leche} onChange={(e) => setLeche(e.target.value)} placeholder="Ver prospecto" aria-invalid={!!errores.leche} />
          </Campo>
        )}
      </div>
      <p className="-mt-2 text-xs text-gray-500">
        Los plazos vienen en el prospecto o en la receta del veterinario. Si la leche viene en horas, divide entre 24 y redondea hacia arriba (108 horas son 5 días).
      </p>
      {fin && nCarne !== null && nLeche !== null && (nCarne > 0 || nLeche > 0) && (
        <Aviso tono="azul" titulo={fin > inicio ? `Última dosis: ${fmtFecha(fin)}` : undefined}>
          {nLeche > 0 && <p>Leche libre desde el {fmtFecha(libreDesde(fin, nLeche))}.</p>}
          {nCarne > 0 && <p>Matadero desde el {fmtFecha(libreDesde(fin, nCarne))}.</p>}
        </Aviso>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Dosis (opcional)" htmlFor="t-dosis">
          <input id="t-dosis" className={claseInput} value={dosis} onChange={(e) => setDosis(e.target.value)} placeholder="Ej.: 5 ml" />
        </Campo>
        <Campo etiqueta="Motivo (opcional)" htmlFor="t-motivo">
          <input id="t-motivo" className={claseInput} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: cojera" />
        </Campo>
      </div>
      <Campo etiqueta="Observaciones (opcional)" htmlFor="t-obs">
        <input id="t-obs" className={claseInput} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Nº de receta, lote del envase…" />
      </Campo>
      <Boton type="submit" tam="lg" className="w-full" cargando={guardando}>
        {boton}
      </Boton>
    </form>
  );
}
