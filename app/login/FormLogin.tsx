"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { IconoOveja } from "@/components/iconos";
import { Aviso, Boton, Campo, claseInput } from "@/components/ui";
import { db } from "@/lib/supabase/client";

export function FormLogin({ destino }: { destino: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    const { error } = await db().auth.signInWithPassword({ email: email.trim(), password: clave });
    if (error) {
      setEnviando(false);
      setError(
        /invalid login credentials/i.test(error.message)
          ? "Email o contraseña incorrectos."
          : /email not confirmed/i.test(error.message)
            ? "Falta confirmar el email de este usuario en Supabase."
            : error.message,
      );
      return;
    }
    router.replace(destino);
    router.refresh();
  };

  return (
    <main className="flex min-h-[85dvh] flex-col justify-center px-6">
      <div className="mx-auto w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="mb-4 grid size-16 place-items-center rounded-2xl bg-emerald-700 text-white shadow-lg shadow-emerald-900/20">
            <IconoOveja className="size-9" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight">Ganadería Control</h1>
          <p className="mt-1 text-sm text-gray-500">Entra con tu usuario para gestionar el rebaño</p>
        </div>

        <form onSubmit={entrar} className="space-y-4">
          <Campo etiqueta="Email" htmlFor="email">
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={claseInput}
            />
          </Campo>
          <Campo etiqueta="Contraseña" htmlFor="clave">
            <input
              id="clave"
              type="password"
              autoComplete="current-password"
              required
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              className={claseInput}
            />
          </Campo>
          {error && <Aviso tono="rojo">{error}</Aviso>}
          <Boton type="submit" tam="lg" className="w-full" cargando={enviando} icono={<Lock className="size-4" />}>
            Entrar
          </Boton>
        </form>
        <p className="mt-6 text-center text-xs text-gray-500">
          Los usuarios se crean desde el panel de Supabase (Authentication → Users).
        </p>
      </div>
    </main>
  );
}
