import type { MetadataRoute } from "next";

// Permite "Añadir a pantalla de inicio" y abrirla como una app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ganadería Control",
    short_name: "Ganadería",
    description: "Gestión del rebaño: madres, partos, crías, sanidad y ventas.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fafaf9",
    theme_color: "#047857",
    lang: "es",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
