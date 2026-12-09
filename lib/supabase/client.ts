import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let cliente: SupabaseClient | undefined;

/**
 * Cliente de Supabase para el navegador. La sesión del usuario viaja en
 * cookies, así que las consultas se hacen con sus permisos (RLS).
 * Llamar solo desde el navegador (efectos o manejadores de eventos).
 */
export function db(): SupabaseClient {
  if (!cliente) {
    cliente = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );
  }
  return cliente;
}
