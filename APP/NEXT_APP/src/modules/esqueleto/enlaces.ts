// Aparte de Barra.tsx, que es un componente de cliente: así también lo pueden leer las páginas de servidor y las pruebas.
import { MENU_HERRAMIENTAS } from "@/lib/tool-menu";
import { MENU_JUEGOS } from "@/lib/menu-juegos";
import { CORREO_CONTACTO } from "@/lib/contacto/envio";

export interface Destino { href: string; nombre: string }
/** Un nombre de la cortina. `ademas` y `secciones` son las otras páginas y las paradas de la portada que también lo marcan como actual. */
export interface Seccion { href: string; nombre: string; dentro: readonly Destino[]; ademas?: readonly string[]; secciones?: readonly string[] }

/** Lo que hago, lo que se usa, lo que se juega, lo que se prueba, lo que se lee y cómo escribirme. */
export const SECCIONES: readonly Seccion[] = [
    {
        href: "/servicios", nombre: "Servicios", ademas: ["/decisiones", "/fallas", "/sobre-mi"], secciones: ["proyectos", "decisiones"], dentro: [
            { href: "/servicios/sistemas-internos", nombre: "Sistemas internos" },
            { href: "/servicios/inteligencia-artificial", nombre: "Inteligencia artificial" },
            { href: "/servicios/tienda-online", nombre: "Tiendas en línea" },
            { href: "/servicios/herramientas-web", nombre: "Herramientas web" },
            { href: "/#proyectos", nombre: "Proyectos" },
            { href: "/decisiones", nombre: "Cómo decido" },
            { href: "/fallas", nombre: "Qué ha fallado" },
            { href: "/sobre-mi", nombre: "Sobre mí" },
        ],
    },
    { href: "/herramientas", nombre: "Herramientas", secciones: ["herramientas"], dentro: MENU_HERRAMIENTAS.map((t) => ({ href: `/herramientas/${t.slug}`, nombre: t.nombre })) },
    { href: "/juegos", nombre: "Juegos", secciones: ["juegos"], dentro: MENU_JUEGOS.map((j) => ({ href: `/juegos/${j.slug}`, nombre: j.nombre })) },
    {
        href: "/indice-web-chilena", nombre: "Laboratorio", ademas: ["/ia", "/investigacion", "/3d", "/como-se-hizo"], secciones: ["indice"], dentro: [
            { href: "/indice-web-chilena", nombre: "Índice web chilena" },
            { href: "/indice-web-chilena/revisa-tu-sitio", nombre: "Revisa tu sitio" },
            { href: "/ia", nombre: "IA en tu navegador" },
            { href: "/investigacion", nombre: "Investigación" },
            { href: "/investigacion/lecturas", nombre: "Lecturas" },
            { href: "/3d", nombre: "Taller 3D" },
            { href: "/escritorio", nombre: "Modo escritorio" },
            { href: "/como-se-hizo", nombre: "Cómo se hizo" },
        ],
    },
    { href: "/blog", nombre: "Blog", dentro: [] },
];

/** Bajo «Hablemos», después de los motivos. */
export const DIRECTO: readonly Destino[] = [
    { href: `mailto:${CORREO_CONTACTO}`, nombre: CORREO_CONTACTO },
    { href: "https://www.linkedin.com/in/nicoholas-lopetegui", nombre: "LinkedIn" },
    { href: "https://github.com/TeguiHD", nombre: "GitHub" },
];

/** Donde no hay cursor no se puede señalar un nombre para ver qué trae: estos van a la vista. */
export const RESTO: readonly Destino[] = [
    { href: "/#proyectos", nombre: "Proyectos" }, { href: "/ia", nombre: "IA en tu navegador" },
    { href: "/decisiones", nombre: "Cómo decido" }, { href: "/investigacion", nombre: "Investigación" },
    { href: "/fallas", nombre: "Qué ha fallado" }, { href: "/3d", nombre: "Taller 3D" },
    { href: "/sobre-mi", nombre: "Sobre mí" }, { href: "/escritorio", nombre: "Modo escritorio" },
    { href: "/como-se-hizo", nombre: "Cómo se hizo" }, { href: "/indice-web-chilena/revisa-tu-sitio", nombre: "Revisa tu sitio" },
];

const estaEn = (ruta: string, href: string) => ruta === href || ruta.startsWith(`${href}/`);
/** En qué sección está el visitante: por la parada de la portada que tiene al frente o por la página. −1 si en ninguna. */
export function seccionActual(ruta: string, parada?: string): number {
    const i = parada ? SECCIONES.findIndex((s) => s.secciones?.includes(parada)) : -1;
    return i >= 0 ? i : SECCIONES.findIndex((s) => estaEn(ruta, s.href) || s.ademas?.some((x) => estaEn(ruta, x)));
}
