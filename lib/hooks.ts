"use client";
import { useCallback, useEffect, useState } from "react";
import { mensajeError } from "./datos";

/**
 * Carga datos al montar la pantalla. `recargar()` vuelve a pedirlos
 * sin vaciar lo que ya se ve.
 */
export function useCarga<T>(cargar: () => Promise<T>, deps: unknown[] = []) {
  const [estado, setEstado] = useState<{ datos?: T; error?: string; cargando: boolean }>({ cargando: true });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vivo = true;
    cargar().then(
      (datos) => vivo && setEstado({ datos, cargando: false }),
      (e) => vivo && setEstado({ error: mensajeError(e), cargando: false }),
    );
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  return { ...estado, recargar };
}

/**
 * Como useState pero recordado durante la sesión del navegador, para que
 * los filtros de una lista sigan puestos al volver de una ficha.
 */
export function useEstadoSesion<T>(clave: string, inicial: T, forzado?: T) {
  const [valor, setValor] = useState<T>(forzado ?? inicial);

  useEffect(() => {
    // Un valor que llega en la URL (p. ej. /crias?destino=FINCA) manda sobre lo guardado
    if (forzado !== undefined) {
      sessionStorage.setItem(clave, JSON.stringify(forzado));
      return;
    }
    const guardado = sessionStorage.getItem(clave);
    if (guardado === null) return;
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setValor(JSON.parse(guardado) as T);
    } catch {
      sessionStorage.removeItem(clave);
    }
  }, [clave, forzado]);

  const cambiar = useCallback(
    (nuevo: T | ((previo: T) => T)) => {
      setValor((previo) => {
        const siguiente = typeof nuevo === "function" ? (nuevo as (p: T) => T)(previo) : nuevo;
        sessionStorage.setItem(clave, JSON.stringify(siguiente));
        return siguiente;
      });
    },
    [clave],
  );

  return [valor, cambiar] as const;
}
