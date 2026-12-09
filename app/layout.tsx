import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { BarraNavegacion } from "@/components/BarraNavegacion";
import { ProveedorAvisos } from "@/components/interactivos";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Ganadería Control", template: "%s · Ganadería Control" },
  description: "Gestión del rebaño: madres, partos, crías, sanidad y ventas.",
  applicationName: "Ganadería Control",
  appleWebApp: { capable: true, title: "Ganadería", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#047857",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className={`${geist.variable} min-h-dvh bg-stone-50 font-sans text-gray-900 antialiased`}>
        <ProveedorAvisos>
          <div className="mx-auto min-h-dvh max-w-2xl pb-[calc(7rem+env(safe-area-inset-bottom))]">{children}</div>
          <BarraNavegacion />
        </ProveedorAvisos>
      </body>
    </html>
  );
}
