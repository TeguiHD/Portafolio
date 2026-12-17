/**
 * Los juegos del sitio. Tres se hicieron aquí y corren dentro de la página, contra un bot (src/modules/juegos/<juego>/);
 * Hypersomnia es un juego libre de otro origen, incrustado desde su sitio en un iframe aislado.
 * Diseño: docs/superpowers/specs/2026-12-16-juegos-propios-design.md.
 */
export const ORIGEN_HYPERSOMNIA = "https://play.hypersomnia.io";

/**
 * El iframe de Hypersomnia, en /juegos/hypersomnia y en el modo escritorio: corre sus scripts y guarda sus datos en su
 * propio origen, puede bloquear el puntero y abrir ventanas que salen del sandbox (el inicio de sesión con Steam o
 * Discord), y nada más: ni formularios ni navegar la página que lo contiene.
 */
export const SANDBOX_HYPERSOMNIA = "allow-scripts allow-same-origin allow-pointer-lock allow-popups allow-popups-to-escape-sandbox";
/** Lo que la página le delega (la Permissions-Policy del sitio lo permite a ORIGEN_HYPERSOMNIA, ver src/proxy.ts). */
export const PERMISOS_HYPERSOMNIA = "fullscreen; gamepad; autoplay";

export type SlugJuego = "gato" | "cuatro-en-linea" | "ajedrez" | "hypersomnia";

export interface Juego {
    slug: SlugJuego;
    nombre: string;
    /** Una línea: qué se hace en el juego. */
    resumen: string;
    /** Un párrafo para su página. */
    descripcion: string;
    /** Hecho aquí (corre dentro de la página) o incrustado desde su propio sitio. */
    tipo: "propio" | "incrustado";
    /** Contra quién se juega, en pocas palabras («Contra un bot, tres niveles»). */
    detalle: string;
    genero: string;
    /** «Qué: cómo», por dispositivo. */
    controles: { pc: string[]; tactil: string[] };
    creditos: { proyecto: string; licencia: string; sitio: string }[];
    /** Solo los incrustados: dónde corre el juego (el src del iframe) y lo que baja al pulsar «Jugar», en MB. */
    url?: string;
    pesoMB?: number;
    /** Ancho y alto preferidos de su ventana en el modo escritorio (px). */
    tam: [number, number];
}

export const JUEGOS: Juego[] = [];

export function juegoPorSlug(slug: string): Juego | undefined {
    return JUEGOS.find((j) => j.slug === slug);
}
