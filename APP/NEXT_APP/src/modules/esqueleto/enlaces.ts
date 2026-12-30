// Aparte de Barra.tsx, que es un componente de cliente: así también lo pueden leer las páginas de servidor y las pruebas.

/** Un lugar del sitio en la barra. `ademas` y `paradas` son las otras páginas y las paradas de la portada que también lo marcan como el lugar en que estás. */
export interface Lugar { href: string; nombre: string; ademas?: readonly string[]; paradas?: readonly string[] }

/** Lo que se vende va siempre a la vista. «Hablemos» va aparte: es donde descansa la gota. */
export const OFICIO: readonly Lugar[] = [
    { href: "/#proyectos", nombre: "Proyectos", paradas: ["proyectos"] },
    { href: "/servicios", nombre: "Servicios" },
];

/** Lo demás, bajo «Explorar». Lo que no está aquí queda en el pie, en el buscador y en la página que lo reúne. */
export const RESTO: readonly Lugar[] = [
    { href: "/herramientas", nombre: "Herramientas", paradas: ["herramientas"] },
    { href: "/juegos", nombre: "Juegos", paradas: ["juegos"] },
    { href: "/laboratorio", nombre: "Laboratorio", ademas: ["/mapa", "/planeta", "/eclipse", "/indice-web-chilena", "/ia", "/investigacion", "/3d", "/como-se-hizo"], paradas: ["indice"] },
    { href: "/blog", nombre: "Blog" },
    { href: "/sobre-mi", nombre: "Sobre mí" },
];

const estaEn = (ruta: string, href: string) => ruta === href || ruta.startsWith(`${href}/`);
/** Dónde está el visitante: por la parada de la portada que tiene al frente o por la página. `como` es el valor de aria-current. */
export function lugarActual(ruta: string, parada?: string): { href: string; como: "location" | "page" | "true" } | null {
    const todos = [...OFICIO, ...RESTO], porParada = parada ? todos.find((l) => l.paradas?.includes(parada)) : undefined;
    if (porParada) return { href: porParada.href, como: "location" };
    const l = todos.find((x) => estaEn(ruta, x.href) || x.ademas?.some((a) => estaEn(ruta, a)));
    return l ? { href: l.href, como: ruta === l.href ? "page" : "true" } : null;
}
