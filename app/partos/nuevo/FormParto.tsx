"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CircleCheck } from "lucide-react";
import { BuscadorMadre } from "@/components/BuscadorMadre";
import { IconoSexo } from "@/components/Crotal";
import { useAvisos } from "@/components/interactivos";
import { Aviso, Boton, BotonEnlace, Campo, Contenido, Encabezado, Segmentado, Tarjeta, claseInput } from "@/components/ui";
import { normalizarCrotal } from "@/lib/crotal";
import { apuntarDiario, mensajeError } from "@/lib/datos";
import { diasEntre, fmtFecha, hoyISO, sumarDias, validarFecha } from "@/lib/fechas";
import { db } from "@/lib/supabase/client";
import type { Madre } from "@/lib/tipos";

type CriaForm = { crotal: string; sexo: "Hembra" | "Macho" };
const nuevaCria = (): CriaForm => ({ crotal: "", sexo: "Hembra" });

export function FormParto({ madreInicial }: { madreInicial?: number }) {
  const avisar = useAvisos();
  const [madre, setMadre] = useState<Madre[]>([]);
  const [fecha, setFecha] = useState(hoyISO());
  const [crias, setCrias] = useState<CriaForm[]>([nuevaCria()]);
  const [ultimoParto, setUltimoParto] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string | null>>({});
  const [avisos, setAvisos] = useState<string[]>([]);
  const [confirmado, setConfirmado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [hecho, setHecho] = useState<{ madre: Madre; n: number } | null>(null);

  const m = madre[0];

  // Último parto de la madre elegida, para avisar de partos duplicados
  useEffect(() => {
    if (!m) return;
    let vivo = true;
    db()
      .from("crias")
      .select("fecha_nacimiento")
      .eq("id_madre_vinculada", m.id)
      .order("fecha_nacimiento", { ascending: false })
      .limit(1)
      .then(({ data }) => vivo && setUltimoParto(data?.[0]?.fecha_nacimiento ?? null));
    return () => {
      vivo = false;
    };
  }, [m]);

  const cambiarNumero = (n: number) => {
    setCrias((actual) => Array.from({ length: n }, (_, i) => actual[i] ?? nuevaCria()));
    setConfirmado(false);
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const crotales = crias.map((c) => normalizarCrotal(c.crotal));
    const err: Record<string, string | null> = {
      madre: m ? null : "Elige la madre",
      fecha:
        validarFecha(fecha) ??
        (m?.fecha_nacimiento && diasEntre(m.fecha_nacimiento, fecha) < 300 ? `La madre nació el ${fmtFecha(m.fecha_nacimiento)}: es demasiado joven` : null),
    };
    crotales.forEach((c, i) => {
      err[`cria${i}`] = !c ? "Pon el crotal" : crotales.indexOf(c) !== i ? "Crotal repetido" : null;
    });
    setErrores(err);
    if (Object.values(err).some(Boolean) || !m) return;

    // Avisos que se pueden saltar confirmando
    if (!confirmado) {
      const lista: string[] = [];
      if (ultimoParto && Math.abs(diasEntre(ultimoParto, fecha)) < 120 && ultimoParto !== fecha)
        lista.push(`Esta madre ya tiene un parto el ${fmtFecha(ultimoParto)} (hace ${Math.abs(diasEntre(ultimoParto, fecha))} días).`);
      if (ultimoParto === fecha) lista.push(`Esta madre ya tiene crías registradas el ${fmtFecha(fecha)}. ¿Es el mismo parto?`);
      const { data: repetidas } = await db()
        .from("crias")
        .select("crotal_nacimiento, fecha_nacimiento")
        .in("crotal_nacimiento", crotales)
        .gte("fecha_nacimiento", sumarDias(fecha, -365))
        .lte("fecha_nacimiento", sumarDias(fecha, 365));
      for (const r of repetidas ?? []) lista.push(`Ya existe una cría con crotal ${r.crotal_nacimiento} nacida el ${fmtFecha(r.fecha_nacimiento)}.`);
      if (lista.length) {
        setAvisos(lista);
        setConfirmado(true);
        return;
      }
    }

    setGuardando(true);
    const sb = db();
    const { error } = await sb.from("crias").insert(
      crias.map((c, i) => ({
        crotal_nacimiento: crotales[i],
        sexo: c.sexo,
        id_madre_vinculada: m.id,
        crotal_madre: m.numero_crotal_adulto,
        fecha_nacimiento: fecha,
        destino: null,
      })),
    );
    if (error) {
      setGuardando(false);
      return avisar(mensajeError(error), "error");
    }
    await apuntarDiario(sb, [
      { tipo: "Parto", crotal_animal: m.numero_crotal_adulto, descripcion: `Parto: ${crotales.join(", ")}`, cantidad_crias: crias.length },
    ]);
    setGuardando(false);
    avisar(`Parto registrado: ${crias.length} ${crias.length === 1 ? "cría" : "crías"}`);
    setHecho({ madre: m, n: crias.length });
  };

  const otro = () => {
    setHecho(null);
    setMadre([]);
    setCrias([nuevaCria()]);
    setAvisos([]);
    setConfirmado(false);
    setUltimoParto(null);
    setErrores({});
  };

  if (hecho)
    return (
      <>
        <Encabezado titulo="Registrar parto" atras="/" />
        <Contenido>
          <Tarjeta className="flex flex-col items-center p-6 text-center">
            <CircleCheck className="size-12 text-emerald-600" />
            <p className="mt-3 text-lg font-semibold">Parto registrado</p>
            <p className="text-sm text-gray-600">
              {hecho.n} {hecho.n === 1 ? "cría" : "crías"} de {hecho.madre.numero_crotal_adulto} · {fmtFecha(fecha)}
            </p>
          </Tarjeta>
          <Boton tam="lg" className="w-full" onClick={otro}>
            Registrar otro parto
          </Boton>
          <div className="grid grid-cols-2 gap-3">
            <BotonEnlace href={`/madres/${hecho.madre.id}`} variante="secundario">
              Ver la madre
            </BotonEnlace>
            <BotonEnlace href="/crias?destino=FINCA" variante="secundario">
              Crías en finca
            </BotonEnlace>
          </div>
        </Contenido>
      </>
    );

  return (
    <>
      <Encabezado titulo="Registrar parto" atras="/" />
      <Contenido>
        <form onSubmit={guardar} className="space-y-5">
          <Campo etiqueta="Madre" error={errores.madre}>
            <BuscadorMadre
              seleccionadas={madre}
              onCambio={(x) => {
                setMadre(x);
                setUltimoParto(null);
                setConfirmado(false);
                setAvisos([]);
              }}
              idInicial={madreInicial}
              autoFocus={!madreInicial}
            />
          </Campo>
          {m && ultimoParto && <p className="-mt-3 px-1 text-sm text-gray-500">Último parto: {fmtFecha(ultimoParto)}</p>}

          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Fecha del parto" htmlFor="fecha" error={errores.fecha}>
              <input
                id="fecha"
                type="date"
                className={claseInput}
                value={fecha}
                max={hoyISO()}
                onChange={(e) => {
                  setFecha(e.target.value);
                  setConfirmado(false);
                }}
                aria-invalid={!!errores.fecha}
              />
            </Campo>
            <Campo etiqueta="Nº de crías">
              <Segmentado
                valor={String(crias.length)}
                onCambio={(v) => cambiarNumero(Number(v))}
                opciones={["1", "2", "3", "4"].map((n) => ({ valor: n, etiqueta: n }))}
              />
            </Campo>
          </div>

          <div className="space-y-3">
            {crias.map((c, i) => (
              <Tarjeta key={i} className="space-y-3 p-4">
                <p className="text-sm font-semibold text-gray-700">Cría {crias.length > 1 ? i + 1 : ""}</p>
                <Campo etiqueta="Crotal corto" htmlFor={`crotal-${i}`} error={errores[`cria${i}`]}>
                  <input
                    id={`crotal-${i}`}
                    className={claseInput}
                    value={c.crotal}
                    placeholder="Ej.: 245"
                    autoCapitalize="characters"
                    aria-invalid={!!errores[`cria${i}`]}
                    onChange={(e) => {
                      const v = e.target.value;
                      setCrias((lista) => lista.map((x, j) => (j === i ? { ...x, crotal: v } : x)));
                      setConfirmado(false);
                    }}
                  />
                </Campo>
                <Segmentado
                  etiqueta="Sexo"
                  valor={c.sexo}
                  onCambio={(v) => setCrias((lista) => lista.map((x, j) => (j === i ? { ...x, sexo: v } : x)))}
                  opciones={[
                    { valor: "Hembra", etiqueta: <><IconoSexo sexo="Hembra" /> Hembra</> },
                    { valor: "Macho", etiqueta: <><IconoSexo sexo="Macho" /> Macho</> },
                  ]}
                />
              </Tarjeta>
            ))}
          </div>

          {confirmado && avisos.length > 0 && (
            <Aviso tono="ambar" titulo="Revisa antes de guardar">
              <ul className="list-disc space-y-1 pl-4">
                {avisos.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
              <p className="mt-2">Si está bien, pulsa otra vez en guardar.</p>
            </Aviso>
          )}

          <Boton type="submit" tam="lg" className="w-full" cargando={guardando}>
            {confirmado && avisos.length ? "Guardar igualmente" : "Guardar parto"}
          </Boton>
          <p className="text-center text-sm text-gray-500">
            ¿La madre no aparece? <Link href="/madres/nueva" className="font-medium text-emerald-700 hover:underline">Dar de alta una madre</Link>
          </p>
        </form>
      </Contenido>
    </>
  );
}
