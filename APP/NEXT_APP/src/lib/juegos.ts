/**
 * Los juegos del sitio. Corren en juegos.devnico.cl (código en infra/juegos), un origen aparte: el modo escritorio y
 * las páginas /juegos/<slug> los muestran en un iframe aislado, así que no pueden leer nada de devnico.cl.
 */
export const ORIGEN_JUEGOS = "https://juegos.devnico.cl";

/**
 * El iframe de un juego, en el modo escritorio y en /juegos/<slug>: corre sus scripts y guarda sus partidas en su propio
 * origen, puede bloquear el puntero, abrir sus enlaces (créditos, sitio de cada proyecto) en una pestaña y descargar
 * archivos (exportar una partida, el código fuente), y nada más: ni formularios ni navegar la página que lo contiene.
 */
export const SANDBOX_JUEGO = "allow-scripts allow-same-origin allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-downloads";
/** Lo que la página le delega (la Permissions-Policy del sitio lo permite a ORIGEN_JUEGOS, ver src/proxy.ts). */
export const PERMISOS_JUEGO = "fullscreen; gamepad; autoplay";

export interface Juego {
    slug: "openttd" | "freedoom";
    nombre: string;
    /** Una línea: qué se hace en el juego. */
    resumen: string;
    /** Un párrafo para su página. */
    descripcion: string;
    /** Dónde corre el juego (el src del iframe). */
    url: string;
    /** Lo que se descarga al pulsar «Jugar», comprimido, en MB. */
    pesoMB: number;
    genero: string;
    /** «Qué: cómo», por dispositivo. */
    controles: { pc: string[]; tactil: string[]; control?: string[] };
    licencias: { proyecto: string; licencia: string; sitio: string }[];
    /** Ancho y alto preferidos de su ventana en el modo escritorio (px). */
    tam: [number, number];
}

export const JUEGOS: Juego[] = [
    {
        slug: "openttd",
        nombre: "OpenTTD",
        resumen: "Construye una empresa de transporte con trenes, camiones, barcos y aviones.",
        descripcion: "OpenTTD es un simulador de transporte libre y de código abierto. Conectas ciudades e industrias con "
            + "vías, carreteras, puertos y aeropuertos, y haces crecer tu empresa durante décadas mientras las ciudades crecen "
            + "a tu alrededor. Esta versión corre completa en el navegador, en español, y guarda tus partidas en tu equipo.",
        url: `${ORIGEN_JUEGOS}/openttd/`,
        pesoMB: 24,
        genero: "Simulación de transporte",
        controles: {
            pc: ["Construir y elegir: clic", "Mover el mapa: arrastrar con el botón derecho", "Acercar y alejar: rueda del mouse"],
            tactil: ["Elegir: tocar", "Mover el mapa: arrastrar un dedo", "Acercar y alejar: pellizcar", "Clic derecho: mantener presionado"],
        },
        licencias: [
            { proyecto: "OpenTTD 15.3", licencia: "GPL-2.0", sitio: "https://www.openttd.org/" },
            { proyecto: "OpenGFX 8.0", licencia: "GPL-2.0", sitio: "https://github.com/OpenTTD/OpenGFX" },
            { proyecto: "OpenSFX 1.0.3", licencia: "CC BY-SA 3.0", sitio: "https://github.com/OpenTTD/OpenSFX" },
        ],
        tam: [1200, 800],
    },
    {
        slug: "freedoom",
        nombre: "Freedoom",
        resumen: "Recorre bases tomadas por monstruos con un arsenal clásico y sal con vida.",
        descripcion: "Freedoom es un shooter en primera persona de contenido completamente libre: niveles, gráficos, música "
            + "y sonidos hechos por su comunidad. Trae dos fases, una de cuatro episodios y otra de 32 niveles seguidos, y "
            + "aquí corre sobre el motor Chocolate Doom, traducido al español, con teclado y mouse, controles táctiles o mando.",
        url: `${ORIGEN_JUEGOS}/freedoom/`,
        pesoMB: 12,
        genero: "Shooter en primera persona",
        controles: {
            pc: ["Moverse: W A S D o las flechas", "Apuntar y disparar: mouse y clic", "Abrir puertas y usar: Espacio o clic derecho",
                "Cambiar de arma: 1 a 7, la rueda o [ ]", "Mapa y menú: Tab y Esc"],
            tactil: ["Moverse: palanca a la izquierda", "Girar: arrastrar en la mitad derecha",
                "Disparar, usar, cambiar de arma, mapa y menú: botones en pantalla"],
            control: ["Moverse: palanca izquierda", "Girar: palanca derecha", "Disparar: A o gatillo derecho", "Usar: B o X",
                "Correr: gatillo izquierdo", "Cambiar de arma: Y, RB o LB", "Mapa y menú: Select y Start"],
        },
        licencias: [
            { proyecto: "Freedoom 0.13.0", licencia: "BSD-3-Clause", sitio: "https://freedoom.github.io/" },
            { proyecto: "Chocolate Doom, versión doom-wasm", licencia: "GPL-2.0", sitio: "https://github.com/cloudflare/doom-wasm" },
        ],
        tam: [980, 780],
    },
];

export function juegoPorSlug(slug: string): Juego | undefined {
    return JUEGOS.find((j) => j.slug === slug);
}
