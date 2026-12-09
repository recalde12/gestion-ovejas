"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BuscadorMadre } from "@/components/BuscadorMadre";
import { useAvisos } from "@/components/interactivos";
import { Boton, Campo, Contenido, Encabezado, claseInput } from "@/components/ui";
import { normalizarCrotal } from "@/lib/crotal";
import { mensajeError, traerMadres } from "@/lib/datos";
import { hoyISO, validarFecha } from "@/lib/fechas";
import { useCarga } from "@/lib/hooks";
import { db } from "@/lib/supabase/client";
import type { Madre } from "@/lib/tipos";

export default function NuevaMadre() {
  const router = useRouter();
  const avisar = useAvisos();
  const { datos: todas = [] } = useCarga(() => traerMadres(db(), "id, numero_crotal_adulto, raza"));
  const [crotal, setCrotal] = useState("");
  const [raza, setRaza] = useState("");
  const [fechaNac, setFechaNac] = useState("");
  const [fechaAlta, setFechaAlta] = useState(hoyISO());
  const [madreBio, setMadreBio] = useState<Madre[]>([]);
  const [errores, setErrores] = useState<Record<string, string | null>>({});
  const [guardando, setGuardando] = useState(false);
  const razas = [...new Set(todas.map((m) => (m.raza ?? "").trim().toUpperCase()).filter(Boolean))].sort();

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const nuevo = normalizarCrotal(crotal);
    const err = {
      crotal: !nuevo
        ? "Pon el crotal"
        : todas.some((m) => normalizarCrotal(m.numero_crotal_adulto) === nuevo)
          ? "Ya hay una madre con ese crotal"
          : null,
      fechaNac: validarFecha(fechaNac),
      fechaAlta: validarFecha(fechaAlta),
    };
    setErrores(err);
    if (Object.values(err).some(Boolean)) return;

    setGuardando(true);
    const { data, error } = await db()
      .from("madres")
      .insert({
        numero_crotal_adulto: nuevo,
        raza: raza.trim().toUpperCase() || null,
        fecha_nacimiento: fechaNac,
        fecha_alta: fechaAlta,
        estado: "Activa",
        madre_id: madreBio[0]?.numero_crotal_adulto ?? null,
      })
      .select("id")
      .single();
    setGuardando(false);
    if (error) return avisar(mensajeError(error), "error");
    avisar(`Madre ${nuevo} dada de alta`);
    router.push(`/madres/${data.id}`);
  };

  return (
    <>
      <Encabezado titulo="Nueva madre" subtitulo="Oveja comprada o fundadora" atras="/madres" />
      <Contenido>
        <p className="text-sm text-gray-600">
          Las corderas nacidas aquí no se dan de alta desde esta pantalla: entra en la ficha de la cría y elige <strong>Recría</strong>.
        </p>
        <form onSubmit={guardar} className="space-y-4">
          <Campo
            etiqueta="Crotal"
            htmlFor="crotal"
            error={errores.crotal}
            ayuda={crotal && normalizarCrotal(crotal) !== crotal ? `Se guardará como ${normalizarCrotal(crotal)}` : "Ej.: ES120000284825"}
          >
            <input id="crotal" className={claseInput} value={crotal} onChange={(e) => setCrotal(e.target.value)} autoCapitalize="characters" autoFocus aria-invalid={!!errores.crotal} />
          </Campo>
          <Campo etiqueta="Raza" htmlFor="raza">
            <input id="raza" className={claseInput} list="razas" value={raza} onChange={(e) => setRaza(e.target.value)} autoCapitalize="characters" placeholder="ASSAF, CRUCE…" />
            <datalist id="razas">
              {razas.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Fecha de nacimiento" htmlFor="nac" error={errores.fechaNac} ayuda="Si no la sabes, pon el 1 de enero del año">
              <input id="nac" type="date" className={claseInput} value={fechaNac} max={hoyISO()} onChange={(e) => setFechaNac(e.target.value)} aria-invalid={!!errores.fechaNac} />
            </Campo>
            <Campo etiqueta="Fecha de alta" htmlFor="alta" error={errores.fechaAlta}>
              <input id="alta" type="date" className={claseInput} value={fechaAlta} max={hoyISO()} onChange={(e) => setFechaAlta(e.target.value)} aria-invalid={!!errores.fechaAlta} />
            </Campo>
          </div>
          <Campo etiqueta="Madre (opcional)" ayuda="Solo si su madre está en el rebaño">
            <BuscadorMadre seleccionadas={madreBio} onCambio={setMadreBio} soloActivas={false} />
          </Campo>
          <Boton type="submit" tam="lg" className="w-full" cargando={guardando}>
            Dar de alta
          </Boton>
        </form>
      </Contenido>
    </>
  );
}
