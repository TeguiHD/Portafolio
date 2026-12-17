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

export const JUEGOS: Juego[] = [
    {
        slug: "gato",
        nombre: "Gato",
        resumen: "Tres en línea contra un bot, en el clásico o en «Infinito», donde cada uno tiene solo tres fichas.",
        descripcion: "El gato de siempre contra un bot con tres niveles: fácil, medio e imbatible, que en el clásico no pierde nunca. "
            + "En «Infinito» cada uno tiene como máximo tres fichas: al poner la cuarta desaparece la más antigua, que se ve "
            + "atenuada desde antes para que puedas planear. Si la misma posición se repite tres veces, es empate.",
        tipo: "propio",
        detalle: "Contra un bot, tres niveles",
        genero: "Juego de tablero",
        controles: {
            pc: ["Jugar: clic en una casilla", "Moverse por el tablero: flechas", "Poner tu X: Enter o Espacio"],
            tactil: ["Jugar: toca una casilla"],
        },
        creditos: [],
        tam: [900, 620],
    },
    {
        slug: "cuatro-en-linea",
        nombre: "Cuatro en línea",
        resumen: "Suelta fichas por columnas y junta cuatro antes que el bot: en fila, en columna o en diagonal.",
        descripcion: "Cuatro en línea contra un bot que piensa por adelantado: fácil mira dos jugadas y a veces se equivoca, medio "
            + "mira seis y difícil se toma hasta un segundo y medio por jugada. Las fichas caen por la columna que elijas; gana "
            + "quien junte cuatro seguidas en horizontal, vertical o diagonal.",
        tipo: "propio",
        detalle: "Contra un bot, tres niveles",
        genero: "Juego de tablero",
        controles: {
            pc: ["Soltar una ficha: clic en una columna", "Elegir columna: flechas izquierda y derecha", "Soltar: Enter o Espacio"],
            tactil: ["Soltar una ficha: toca una columna"],
        },
        creditos: [],
        tam: [900, 640],
    },
    {
        slug: "hypersomnia",
        nombre: "Hypersomnia",
        resumen: "Disparos vistos desde arriba, en rondas cortas contra bots o contra otras personas en línea.",
        descripcion: "Hypersomnia es un juego libre de disparos visto desde arriba: dos bandos, una bomba que plantar o desactivar y "
            + "rondas cortas en mapas hechos por su comunidad. Se juega como invitado, sin cuenta, en servidores en línea donde los "
            + "bots completan los equipos. Lo hace un equipo independiente con código abierto; aquí se carga desde su sitio oficial.",
        tipo: "incrustado",
        detalle: "En línea, con bots y otras personas",
        genero: "Disparos visto desde arriba",
        controles: {
            pc: ["Moverse: W A S D", "Apuntar y disparar: mouse y clic", "Comprar armas: T", "Menú y pausa: Esc"],
            tactil: [],
        },
        creditos: [{ proyecto: "Hypersomnia", licencia: "AGPL-3.0", sitio: "https://github.com/TeamHypersomnia/Hypersomnia" }],
        url: `${ORIGEN_HYPERSOMNIA}/`,
        pesoMB: 32,
        tam: [1600, 960],
    },
];

export function juegoPorSlug(slug: string): Juego | undefined {
    return JUEGOS.find((j) => j.slug === slug);
}
