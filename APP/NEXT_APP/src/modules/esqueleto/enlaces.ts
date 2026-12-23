// Aparte de Barra.tsx, que es un componente de cliente: la portada arma su lista en el servidor y ahí no podría leerla.
/** Un destino de la barra. Con `menu`, es un botón que abre un panel; `ademas` y `secciones` son las otras páginas y las paradas de la portada que también lo marcan como actual. */
export interface EnlaceBarra { href: string; texto: string; menu?: "herramientas" | "juegos" | "explorar"; ademas?: string[]; secciones?: string[] }

/** Los tres menús del sitio: lo que se usa, lo que se juega y lo que se lee o se prueba. */
export const MENUS: EnlaceBarra[] = [
    { href: "/herramientas", texto: "Herramientas", menu: "herramientas", secciones: ["herramientas"] },
    { href: "/juegos", texto: "Juegos", menu: "juegos", secciones: ["juegos"] },
    { href: "/indice-web-chilena", texto: "Explorar", menu: "explorar", ademas: ["/blog", "/ia", "/investigacion", "/3d", "/como-se-hizo", "/sobre-mi"], secciones: ["indice", "blog"] },
];
export const ENLACES: EnlaceBarra[] = [{ href: "/servicios", texto: "Servicios" }, { href: "/#proyectos", texto: "Proyectos" }, ...MENUS];
