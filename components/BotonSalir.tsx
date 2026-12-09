"use client";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { db } from "@/lib/supabase/client";

export function BotonSalir() {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label="Cerrar sesión"
      title="Cerrar sesión"
      onClick={async () => {
        await db().auth.signOut();
        router.replace("/login");
        router.refresh();
      }}
      className="grid size-10 place-items-center rounded-full text-gray-600 hover:bg-gray-200/60"
    >
      <LogOut className="size-5" />
    </button>
  );
}
