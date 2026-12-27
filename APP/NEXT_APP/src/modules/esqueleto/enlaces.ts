// Aparte de Barra.tsx, que es un componente de cliente: así también lo pueden leer las páginas de servidor.
/** Un destino de la barra. Con `menu`, es un botón que abre un panel; `ademas` y `secciones` son las otras páginas y las paradas de la portada que también lo marcan como actual. */
export interface EnlaceBarra { href: string; texto: string; menu?: "servicios" | "herramientas" | "juegos" | "laboratorio"; ademas?: string[]; secciones?: string[] }

/** Lo que hago, lo que se usa, lo que se juega, lo que se prueba y lo que se lee. Los mismos cinco en todas las páginas. */
export const ENLACES: EnlaceBarra[] = [
    { href: "/servicios", texto: "Servicios", menu: "servicios", ademas: ["/decisiones", "/fallas", "/sobre-mi"], secciones: ["proyectos", "decisiones"] },
    { href: "/herramientas", texto: "Herramientas", menu: "herramientas", secciones: ["herramientas"] },
    { href: "/juegos", texto: "Juegos", menu: "juegos", secciones: ["juegos"] },
    { href: "/indice-web-chilena", texto: "Laboratorio", menu: "laboratorio", ademas: ["/ia", "/investigacion", "/3d", "/como-se-hizo"], secciones: ["indice"] },
    { href: "/blog", texto: "Blog", secciones: ["blog"] },
];
