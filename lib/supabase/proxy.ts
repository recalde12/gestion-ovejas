import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const RUTAS_PUBLICAS = ["/login"];

/**
 * Refresca la sesión de Supabase en cada petición y manda a /login a quien
 * no la tenga. Se ejecuta desde proxy.ts (el antiguo middleware de Next).
 */
export async function actualizarSesion(request: NextRequest) {
  let respuesta = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(lista, cabeceras) {
          lista.forEach(({ name, value }) => request.cookies.set(name, value));
          respuesta = NextResponse.next({ request });
          lista.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
          Object.entries(cabeceras ?? {}).forEach(([clave, valor]) => respuesta.headers.set(clave, valor));
        },
      },
    },
  );

  // No poner código entre createServerClient y getClaims (recomendación de Supabase).
  const { data } = await supabase.auth.getClaims();
  const conSesion = Boolean(data?.claims);

  const ruta = request.nextUrl.pathname;
  const esPublica = RUTAS_PUBLICAS.some((r) => ruta === r || ruta.startsWith(`${r}/`));

  // Solo en `next dev` y con DEV_SIN_LOGIN=1 en .env.development.local: permite
  // probar pantallas en local sin iniciar sesión. Nunca se activa en Vercel.
  const sinLoginEnDesarrollo =
    process.env.NODE_ENV === "development" && process.env.DEV_SIN_LOGIN === "1";

  const redirigir = (destino: URL) => {
    const r = NextResponse.redirect(destino);
    respuesta.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  if (!conSesion && !esPublica && !sinLoginEnDesarrollo) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = ruta !== "/" ? `?siguiente=${encodeURIComponent(ruta + request.nextUrl.search)}` : "";
    return redirigir(url);
  }

  if (conSesion && esPublica) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return redirigir(url);
  }

  return respuesta;
}
