/**
 * Los íconos de las apps del modo escritorio, dibujados para el sitio (48 × 48). Siguen la idea de los íconos de objetos
 * de Windows 11 (una carpeta es una carpeta, el correo un sobre), con trazo y colores propios. Son texto fijo de este
 * archivo: nunca llevan datos de fuera. `u` es un prefijo único para los ids de los degradados de cada copia.
 */
export type IconoSistema =
    | "carpeta" | "carpeta-proyectos" | "carpeta-servicios" | "carpeta-herramientas" | "carpeta-documentos"
    | "correo" | "noticias" | "fotos" | "configuracion" | "documento" | "grafico" | "perfil" | "plano"
    | "explorador" | "escritorio" | "imagen" | "enlace" | "widgets"
    | "carpeta-juegos" | "juego-taca-taca" | "juego-guerra-de-agua" | "juego-pool" | "juego-rayuela" | "juego-dudo" | "juego-carioca" | "juego-solitario" | "juego-se-corto-la-luz" | "juego-garabato" | "juego-bachillerato" | "juego-batalla-naval" | "juego-antes-o-despues" | "juego-cinco-letras" | "juego-la-feria" | "juego-turno-de-noche" | "juego-comuna" | "juego-pichanga" | "juego-volantines" | "juego-empalme" | "juego-colectivo" | "juego-gato" | "juego-cuatro-en-linea" | "juego-ajedrez" | "juego-buscaminas" | "juego-sudoku" | "juego-damas" | "juego-reversi" | "juego-hypersomnia";

const lineal = (id: string, a: string, b: string, x2 = 0, y2 = 1) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

/** Carpeta: el fondo con su pestaña, el frente más claro y un brillo en el borde de arriba; con emblema opcional. */
function carpeta(u: string, emblema = "", frente: [string, string] = ["#ffe18f", "#f6b93b"]): string {
    return `<defs>${lineal(`${u}a`, "#f4bf4f", "#dc9419")}${lineal(`${u}b`, frente[0], frente[1])}</defs>`
        + `<path d="M4 11.5A3.5 3.5 0 0 1 7.5 8h10.1c.9 0 1.8.4 2.4 1l2.6 2.6h17.9a3.5 3.5 0 0 1 3.5 3.5V36.5a3.5 3.5 0 0 1-3.5 3.5h-33A3.5 3.5 0 0 1 4 36.5Z" fill="url(#${u}a)"/>`
        + `<path d="M4 18.5A3.5 3.5 0 0 1 7.5 15h33a3.5 3.5 0 0 1 3.5 3.5v18a3.5 3.5 0 0 1-3.5 3.5h-33A3.5 3.5 0 0 1 4 36.5Z" fill="url(#${u}b)"/>`
        + `<path d="M7.5 15.6h33" stroke="#fff" stroke-opacity=".6" stroke-width="1.1" stroke-linecap="round"/>`
        + emblema;
}
const trazo = (d: string, color = "#b4730f") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;

/** Cifras dibujadas con trazos en una caja de 4 × 6: un <text> se colaría en el texto de la etiqueta del ícono. */
const GLIFOS: Record<string, string> = {
    "1": "M1.1 1.3 2.5 0v6",
    "2": "M.4 1.5C.6.5 1.3 0 2.1 0c.9 0 1.6.7 1.6 1.6 0 .7-.4 1.3-1.1 1.9L.3 6h3.5",
    "3": "M.5 0h3L1.8 2.4c1.2 0 2 .7 2 1.8S3 6 1.9 6C1.2 6 .6 5.7.3 5.2",
    "5": "M3.5 0H.9L.6 2.8c.4-.4 1-.6 1.5-.6 1.1 0 1.8.8 1.8 1.9S3.1 6 2 6C1.2 6 .7 5.7.3 5.2",
    "8": "M2 2.8a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 1 1 0 2.8Zm0 0a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 1 0 0-3.2Z",
    "9": "M3.6 2.1c0 1-.7 1.8-1.6 1.8S.4 3.1.4 2.1 1.1 0 2 0s1.6.9 1.6 2.1v1C3.6 4.9 2.8 6 1.6 6 1 6 .6 5.8.3 5.4",
};
/** Una cifra centrada en x con la base en y (como text-anchor="middle"). */
const cifra = (n: string, x: number, y: number, color: string, alto = 5.4) => {
    const e = alto / 6;
    return `<path transform="translate(${+(x - 2 * e).toFixed(2)} ${+(y - alto).toFixed(2)}) scale(${+e.toFixed(3)})" d="${GLIFOS[n]}" fill="none" stroke="${color}" stroke-width="${+(1.35 / e).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
};

export const DIBUJOS: Record<IconoSistema, (u: string) => string> = {
    carpeta: (u) => carpeta(u),
    // Proyectos: capas apiladas, el trabajo hecho.
    "carpeta-proyectos": (u) => carpeta(u, trazo("M24 21.5l7.5 3.6-7.5 3.6-7.5-3.6Z M16.5 29.2l7.5 3.6 7.5-3.6")),
    // Servicios: maletín.
    "carpeta-servicios": (u) => carpeta(u, trazo("M17.5 24.5h13a1.5 1.5 0 0 1 1.5 1.5v6.5a1.5 1.5 0 0 1-1.5 1.5h-13a1.5 1.5 0 0 1-1.5-1.5V26a1.5 1.5 0 0 1 1.5-1.5Z M21 24.5v-1.8a1.2 1.2 0 0 1 1.2-1.2h3.6a1.2 1.2 0 0 1 1.2 1.2v1.8 M16 28.6h16")),
    // Herramientas: llave.
    "carpeta-herramientas": (u) => carpeta(u, trazo("M28.6 22.2a4 4 0 0 0-5 5.2l-6 6a1.6 1.6 0 0 0 2.3 2.3l6-6a4 4 0 0 0 5.2-5l-2.4 2.4-2.2-.3-.3-2.2Z")),
    // Documentos: hoja con renglones.
    "carpeta-documentos": (u) => carpeta(u, trazo("M20 21.5h6.5l3.5 3.5v9a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-11.5a1 1 0 0 1 1-1Z M22 29h6 M22 32h4")),
    // Juegos: un mando.
    "carpeta-juegos": (u) => carpeta(u, trazo("M19.6 23.5h8.8a4.6 4.6 0 0 1 4.4 3.3l1.1 4.4a2.3 2.3 0 0 1-3.9 2.2L28 31.5h-8l-2 1.9a2.3 2.3 0 0 1-3.9-2.2l1.1-4.4a4.6 4.6 0 0 1 4.4-3.3Z M19.5 26.3v3 M18 27.8h3 M28.3 27.2h.01 M30 29.2h.01")),
    // Los juegos: cada uno en su tablero. Las fichas de quien juega van en el acento y las del bot en naranja, como en el juego.
    "juego-gato": (u) => `<defs>${lineal(`${u}a`, "#334155", "#0f172a", 1, 1)}</defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/><rect x="4.5" y="4.5" width="39" height="39" rx="8.5" fill="none" stroke="#fff" stroke-opacity=".12"/>`
        + `<path d="M19 10v28M29 10v28M10 19h28M10 29h28" stroke="#94a3b8" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/>`
        + `<path d="M21 21l6 6M27 21l-6 6" stroke="#5eead4" stroke-width="2.8" stroke-linecap="round"/>`
        + `<circle cx="34" cy="14" r="3.3" fill="none" stroke="#fb923c" stroke-width="2.6"/>`,

    "juego-cuatro-en-linea": (u) => `<defs>${lineal(`${u}a`, "#3b82f6", "#1e3a8a", 1, 1)}</defs>`
        + `<rect x="4" y="6" width="40" height="36" rx="7" fill="url(#${u}a)"/><path d="M10.5 7h27" stroke="#fff" stroke-opacity=".35" stroke-width="1.1" stroke-linecap="round"/>`
        + [[0, 0, ""], [1, 0, ""], [2, 0, ""], [3, 0, ""], [0, 1, ""], [1, 1, ""], [2, 1, "#fb923c"], [3, 1, ""], [0, 2, ""], [1, 2, "#fb923c"], [2, 2, "#5eead4"], [3, 2, ""], [0, 3, "#5eead4"], [1, 3, "#fb923c"], [2, 3, "#5eead4"], [3, 3, "#5eead4"]]
            .map(([c, f, color]) => `<circle cx="${11.5 + Number(c) * 8.33}" cy="${13 + Number(f) * 7.7}" r="3.1" fill="${color || "#0b1220"}" fill-opacity="${color ? 1 : 0.55}"/>`).join(""),

    "juego-ajedrez": (u) => `<defs>${lineal(`${u}a`, "#ffffff", "#e2e8f0")}<clipPath id="${u}c"><rect x="4" y="4" width="40" height="40" rx="7"/></clipPath></defs>`
        + `<g clip-path="url(#${u}c)"><rect x="4" y="4" width="40" height="40" fill="#e3e7ee"/>`
        + [[1, 0], [3, 0], [0, 1], [2, 1], [1, 2], [3, 2], [0, 3], [2, 3]].map(([c, f]) => `<rect x="${4 + c * 10}" y="${4 + f * 10}" width="10" height="10" fill="#8e9aad"/>`).join("") + `</g>`
        + `<rect x="4.5" y="4.5" width="39" height="39" rx="6.5" fill="none" stroke="#0f172a" stroke-opacity=".18"/>`
        + `<g stroke="#0f172a" stroke-width="1.6" stroke-linejoin="round" fill="url(#${u}a)"><circle cx="24" cy="16.5" r="4.6"/><path d="M19.6 33.5c.4-4.4 1.8-8 3.1-11.4h2.6c1.3 3.4 2.7 7 3.1 11.4Z"/><path d="M15.5 38.5c0-3 2.4-5 5-5h7c2.6 0 5 2 5 5Z"/></g>`,

    // Buscaminas: losetas en relieve, dos abiertas con su número, una bandera y una mina.
    "juego-buscaminas": (u) => `<defs>${lineal(`${u}a`, "#334155", "#0f172a", 1, 1)}</defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/>`
        + [[0, 0, 0], [1, 0, 0], [2, 0, 1], [0, 1, 0], [1, 1, 1], [2, 1, 1], [0, 2, 1], [1, 2, 1], [2, 2, 0]]
            .map(([c, f, abierta]) => `<rect x="${8.5 + c * 10.8}" y="${8.5 + f * 10.8}" width="9.4" height="9.4" rx="2" fill="${abierta ? "#0b1220" : "#64748b"}" fill-opacity="${abierta ? 0.55 : 1}"/>`).join("")
        + cifra("1", 32.6, 16, "#5eead4") + cifra("2", 21.8, 26.8, "#4ade80")
        + `<path d="M12 30.5v6.6M12 30.8h4.6l-1.3 1.7 1.3 1.7H12" stroke="#f8fafc" stroke-width="1" fill="#fb923c" stroke-linejoin="round"/>`
        + `<circle cx="35.4" cy="35.4" r="2.6" fill="#f8fafc"/><path d="M35.4 31.2v8.4M31.2 35.4h8.4" stroke="#f8fafc" stroke-width="1.1" stroke-linecap="round"/>`
        + `<rect x="4.5" y="4.5" width="39" height="39" rx="8.5" fill="none" stroke="#fff" stroke-opacity=".12"/>`,

    // Sudoku: papel con la grilla de 3 × 3 y algunas cifras.
    "juego-sudoku": (u) => `<defs>${lineal(`${u}a`, "#ffffff", "#e2e8f0")}</defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/><rect x="4.5" y="4.5" width="39" height="39" rx="8.5" fill="none" stroke="#0f172a" stroke-opacity=".16"/>`
        + `<path d="M17.3 9v30M30.7 9v30M9 17.3h30M9 30.7h30" stroke="#0f172a" stroke-opacity=".55" stroke-width="1.4"/>`
        + `<path d="M12.7 9v30M21.8 9v30M26.2 9v30M35.3 9v30M9 12.7h30M9 21.8h30M9 26.2h30M9 35.3h30" stroke="#0f172a" stroke-opacity=".16" stroke-width=".8"/>`
        + [["5", 13, 16.2, "#0f172a"], ["3", 24, 16.2, "#0f766e"], ["8", 35, 25.2, "#0f172a"], ["1", 13, 34.2, "#0f766e"], ["9", 24, 34.2, "#0f172a"]]
            .map(([n, x, y, color]) => cifra(n as string, x as number, (y as number) - 0.9, color as string, 5)).join(""),

    // Damas: un tablero de madera con una pieza clara coronada y una oscura.
    "juego-damas": (u) => `<defs>${lineal(`${u}a`, "#e7c9a0", "#d4a373")}<clipPath id="${u}c"><rect x="4" y="4" width="40" height="40" rx="7"/></clipPath>${lineal(`${u}p`, "#fff7ed", "#e5d3bd")}${lineal(`${u}n`, "#7f1d1d", "#450a0a")}</defs>`
        + `<g clip-path="url(#${u}c)"><rect x="4" y="4" width="40" height="40" fill="url(#${u}a)"/>`
        + [[1, 0], [3, 0], [0, 1], [2, 1], [1, 2], [3, 2], [0, 3], [2, 3]].map(([c, f]) => `<rect x="${4 + c * 10}" y="${4 + f * 10}" width="10" height="10" fill="#7c4a24"/>`).join("") + `</g>`
        + `<circle cx="19" cy="29" r="7.2" fill="url(#${u}p)" stroke="#0f172a" stroke-opacity=".35"/><circle cx="19" cy="29" r="4.6" fill="none" stroke="#a16207" stroke-opacity=".55"/>`
        + `<path d="M15.6 30.6l.9-4 2.5 2.1 2.5-2.1.9 4Z" fill="#d97706"/>`
        + `<circle cx="29" cy="19" r="7.2" fill="url(#${u}n)" stroke="#000" stroke-opacity=".35"/><circle cx="29" cy="19" r="4.6" fill="none" stroke="#fca5a5" stroke-opacity=".35"/>`
        + `<rect x="4.5" y="4.5" width="39" height="39" rx="6.5" fill="none" stroke="#0f172a" stroke-opacity=".2"/>`,

    // Pool: el paño, la 8 y el taco que llega.
    "juego-pool": (u) => `<defs>${lineal(`${u}a`, "#1f8a5e", "#0d4a33", 0, 1)}<radialGradient id="${u}b" cx=".36" cy=".3" r=".8"><stop stop-color="#5b606d"/><stop offset=".45" stop-color="#1c1e25"/><stop offset="1" stop-color="#08090c"/></radialGradient></defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="#7a3f1f"/><rect x="7" y="7" width="34" height="34" rx="6" fill="url(#${u}a)"/><circle cx="9.500" cy="9.500" r="4" fill="#0a0c10"/>`
        + `<path d="M43 39.500 32.500 31l1-1.200L44 37.500Z" fill="#e9c48b"/><ellipse cx="24.500" cy="28" rx="11" ry="9.500" fill="#000" opacity=".28"/><circle cx="23" cy="25" r="11" fill="url(#${u}b)"/><circle cx="21" cy="22.500" r="5.600" fill="#f6f1e2"/>`
        + `<path d="M21 22.300a1.700 1.600 0 1 0 0-3.200 1.700 1.600 0 0 0 0 3.200Zm0 0a2 1.900 0 1 0 0 3.700 2 1.900 0 0 0 0-3.700Z" fill="none" stroke="#14161b" stroke-width="1.300"/>`,

    // La Feria: el toldo a rayas y el cajón con fruta.
    "juego-la-feria": (u) => `<defs>${lineal(`${u}a`, "#33548c", "#e9a07a", 0, 1)}</defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/>`
        + `<circle cx="15" cy="27" r="6.5" fill="#ff8b22"/><circle cx="27" cy="25" r="8" fill="#3f9a4c"/><path d="M23 18.500c-2 4-2 9 0 13M31 18.500c2 4 2 9 0 13M27 17v16" fill="none" stroke="#1c5a30" stroke-width="1.600"/><circle cx="36.500" cy="28" r="5" fill="#e8364c"/>`
        + `<path d="M8 30h32v8a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2Z" fill="#c28b50"/><path d="M8 35h32" stroke="#7d5229" stroke-width="1.400"/>`
        + `<path d="M4 13a9 9 0 0 1 9-9h22a9 9 0 0 1 9 9v1.500a4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0Z" fill="#fff6e6"/><path d="M12 4.100V14.500a4 4 0 0 1-8 0V13a9 9 0 0 1 8-8.900ZM20 4h8v10.500a4 4 0 0 1-8 0ZM36 4.100V14.500a4 4 0 0 0 8 0V13a9 9 0 0 0-8-8.900Z" fill="#e2483f"/>`,

    // Turno de noche: el rack con una luz en rojo y la luna.
    "juego-turno-de-noche": (u) => `<defs>${lineal(`${u}a`, "#33528f", "#0f1b36", 0, 1)}</defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/><path d="M38.500 14.200a5.600 5.600 0 1 1-6.300-7.400 4.600 4.600 0 0 0 6.300 7.400Z" fill="#ffe9b8"/>`
        + `<rect x="10" y="13" width="19" height="27" rx="2.500" fill="#0a1226"/><rect x="12" y="15.500" width="15" height="6" rx="1.200" fill="#3b5488"/><rect x="12" y="23.500" width="15" height="6" rx="1.200" fill="#3b5488"/><rect x="12" y="31.500" width="15" height="6" rx="1.200" fill="#3b5488"/>`
        + `<circle cx="15" cy="18.500" r="1.500" fill="#6fe3cf"/><circle cx="15" cy="26.500" r="1.500" fill="#ff6a55"/><circle cx="15" cy="34.500" r="1.500" fill="#6fe3cf"/><path d="M19 18.500h5.500M19 26.500h5.500M19 34.500h5.500" stroke="#8fa6d6" stroke-width="1.400" stroke-linecap="round"/>`
        + `<path d="M33 29.500l3.200 3-3.200 3M37.500 36h3.500" fill="none" stroke="#6fe3cf" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,

    // Comuna: la silueta de Quilpué como pieza de madera.
    "juego-comuna": (u) => `<defs>${lineal(`${u}a`, "#35528c", "#17233f", 0, 1)}<path id="${u}c" d="M15.7 15.5L16.9 20.0L18.8 21.3L21.0 22.4L23.9 23.2L26.0 23.9L27.6 24.3L29.0 24.0L30.5 22.4L34.0 21.3L35.7 20.1L36.3 22.3L37.1 24.6L37.5 27.5L35.8 27.9L35.6 28.3L34.1 29.3L31.4 28.9L28.5 29.2L25.6 29.8L24.8 30.3L22.8 29.1L21.4 28.7L19.7 27.8L17.9 26.7L16.1 26.3L13.2 25.2L11.4 24.1L11.3 22.3L11.3 20.4L10.8 18.2L11.8 15.7L13.3 14.8Z"/></defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/>`
        + `<g fill="#a4632a"><use href="#${u}c" y="3"/><use href="#${u}c" y="2"/><use href="#${u}c" y="1"/></g><use href="#${u}c" fill="#f0b662" stroke="#ffdf9f" stroke-width=".6"/>`,

    // Volantines: uno turquesa contra el cielo de la tarde, con su hilo y su cola.
    "juego-volantines": (u) => `<defs>${lineal(`${u}a`, "#3a2f63", "#f0a070", 0, 1)}</defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/>`
        + `<path d="M4 36.5c7-5 12-2 18-4.5s13-4 22 1V35a9 9 0 0 1-9 9H13a9 9 0 0 1-9-9Z" fill="#2a2147"/>`
        + `<path d="M11 41c2-9 6-15 14.5-20" fill="none" stroke="#fff" stroke-width="1.3"/><path d="M20.500 26.500c-3 .5-3.500 3.500-6 3.800" fill="none" stroke="#19c3af" stroke-width="2" stroke-linecap="round"/>`
        + `<path d="m37 9.500-3 13.500-13 3 3-13.500Z" fill="#eafffb"/><path d="M37 9.500 24 12.500l-3 13.500Z" fill="#19c3af"/><path d="M37 9.500 21 26M24 12.500c6 1.500 8.500 4.500 10 10.500" fill="none" stroke="#5a3a20" stroke-opacity=".7" stroke-width="1"/>`
        + `<rect x="4.500" y="4.500" width="39" height="39" rx="8.500" fill="none" stroke="#fff" stroke-opacity=".12"/>`,

    // Pichanga: la cancha a tiza sobre el asfalto, y el balón en el punto.
    "juego-rayuela": (u) => `<defs>${lineal(`${u}a`, "#c9824c", "#8f4f29", 0, 1)}${lineal(`${u}b`, "#2f74ad", "#1c4a74", 0, 1)}${lineal(`${u}c`, "#f3f5f8", "#8d96a4", 0, 1)}</defs>`
        + `<path d="M9 5.5h30a1.6 1.6 0 0 1 1.6 1.4L42 17H6l1.4-10.1A1.6 1.6 0 0 1 9 5.5Z" fill="url(#${u}b)"/><path d="M6.6 11.2h34.8" stroke="#12324f" stroke-width="1.2"/>`
        + `<path d="M6 16.5h36l3 20.5H3Z" fill="url(#${u}a)"/><path d="M6 16.5 3 37M42 16.5 45 37" stroke="#efe0c4" stroke-width="2.4"/><rect x="2" y="36" width="44" height="7" rx="1.6" fill="url(#${u}b)"/><rect x="2" y="35.4" width="44" height="2.4" rx="1.1" fill="#efe0c4"/>`
        + `<path d="M3.2 25.4h41.6" stroke="#fff" stroke-width="1.7"/><ellipse cx="25" cy="29.6" rx="8.2" ry="4.6" fill="#5d3118" fill-opacity=".55"/>`
        + `<path d="M16.4 23.4v3.9c0 2.5 3.4 4.5 7.6 4.5s7.6-2 7.6-4.5v-3.9Z" fill="url(#${u}c)"/><ellipse cx="24" cy="23.4" rx="7.6" ry="4.5" fill="#dfe4ea"/><ellipse cx="24" cy="23.4" rx="4.7" ry="2.7" fill="#12a594"/>`,
    "juego-dudo": (u) => `<defs>${lineal(`${u}a`, "#b9743c", "#6b3a1a", 0, 1)}${lineal(`${u}b`, "#14b8a6", "#0b6f66", 0, 1)}${lineal(`${u}c`, "#fff8e8", "#dcccab", 0, 1)}</defs>`
        + `<path d="M13.6 6.4C14 4.6 18.6 3.5 24 3.5s10 1.1 10.4 2.9L39 33H9Z" fill="url(#${u}a)"/><path d="M12.3 14.2h23.4l1.9 9.6H10.5Z" fill="url(#${u}b)"/>`
        + `<ellipse cx="24" cy="6.8" rx="10.3" ry="2.9" fill="#d9a066"/><path d="M12.5 13.2h23M10.7 24.9h26.7" stroke="#f0d3a4" stroke-width="1" stroke-dasharray="2 1.6"/><rect x="7.5" y="31.3" width="33" height="4" rx="2" fill="#4a2610"/>`
        + `<g transform="rotate(-9 14 36)"><rect x="6" y="28.5" width="15.5" height="15.5" rx="3.8" fill="url(#${u}c)" stroke="#8d7547" stroke-width=".7"/><circle cx="13.75" cy="36.25" r="3" fill="#c22c1e"/></g>`
        + `<g transform="rotate(7 34 36)"><rect x="26" y="28.5" width="15.5" height="15.5" rx="3.8" fill="url(#${u}c)" stroke="#8d7547" stroke-width=".7"/><g fill="#1c1a2c"><circle cx="30" cy="32.5" r="1.5"/><circle cx="37.5" cy="32.5" r="1.5"/><circle cx="33.75" cy="36.25" r="1.5"/><circle cx="30" cy="40" r="1.5"/><circle cx="37.5" cy="40" r="1.5"/></g></g>`,
    "juego-guerra-de-agua": (u) => `<defs>${lineal(`${u}a`, "#2f86c9", "#174f8a", 0, 1)}${lineal(`${u}b`, "#ff7d6b", "#d43a4c", 0, 1)}${lineal(`${u}c`, "#e8faff", "#7fd6ff", 0, 1)}</defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/><path d="M4 33.5c5-3 9-3 13.5 0s9 3 13.5 0 9-3 13 0V35a9 9 0 0 1-9 9H13a9 9 0 0 1-9-9Z" fill="#7fd6ff" fill-opacity=".38"/>`
        + `<g fill="url(#${u}c)"><circle cx="33.5" cy="13" r="2.6"/><circle cx="39" cy="17.5" r="1.7"/><circle cx="39.5" cy="10" r="1.5"/><circle cx="28.5" cy="11" r="1.6"/></g>`
        + `<g transform="rotate(-24 20 28)"><path d="M20 11.5c6.5 5.300 10 10 10 15a10 10 0 0 1-20 0c0-5 3.5-9.700 10-15Z" fill="url(#${u}b)"/><path d="m17.300 11.800 2.700-3.400 2.700 3.400Z" fill="#a82438"/><path d="M14 25.5c.2-3 1.600-5.600 3.600-7.800" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2.2" stroke-linecap="round"/></g>`,
    "juego-carioca": (u) => `<defs>${lineal(`${u}a`, "#fffefa", "#e6dfcd", 0, 1)}${lineal(`${u}b`, "#c8443b", "#8e2720", 0, 1)}</defs>`
        + `<g stroke="#5c4a34" stroke-opacity=".45" stroke-width=".7"><rect x="9.5" y="9.5" width="20" height="29" rx="3" transform="rotate(-21 21 40)" fill="url(#${u}b)"/><rect x="12" y="6.5" width="20" height="29" rx="3" transform="rotate(-7 22 40)" fill="url(#${u}a)"/><rect x="18.5" y="7.5" width="21.5" height="31" rx="3.2" transform="rotate(11 29 40)" fill="url(#${u}a)"/></g>`
        + `<g transform="rotate(-7 22 40)"><path d="M16.800 15.400s-3.600-2.500-3.600-4.900a2 2 0 0 1 3.600-1.200 2 2 0 0 1 3.600 1.200c0 2.400-3.600 4.900-3.600 4.900Z" fill="#c9302a"/></g>`
        + `<g transform="rotate(11 29 40)"><path d="M29.500 13.500 37 22h-7.500Z" fill="#e8483c"/><path d="M29.500 13.500 22 22h7.500Z" fill="#f6b339"/><path d="M29.500 32 37 22h-7.500Z" fill="#2a7f9e"/><path d="M29.500 32 22 22h7.500Z" fill="#4b9a5b"/><path d="M29.500 32c-2.600 1.600 1.600 2.600-.4 4.600" fill="none" stroke="#7a5a3a" stroke-width="1.1" stroke-linecap="round"/></g>`,
    // Se cortó la luz: una casa de noche, con una sola ventana encendida y el rayo.
    "juego-se-corto-la-luz": (u) => `<defs>${lineal(`${u}a`, "#25346b", "#0b1228", 0, 1)}${lineal(`${u}b`, "#ffe9a8", "#ffb937", 0, 1)}</defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/><path d="M4 36h40v-1a9 9 0 0 1-9 9H13a9 9 0 0 1-9-9Z" fill="#070c1b"/>`
        + `<path d="M9 23.500 20.500 13.500 32 23.500V37H9Z" fill="#46598f"/><path d="M6.500 24.500 20.500 12l14 12.500" fill="none" stroke="#8a9bd0" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>`
        + `<rect x="13" y="25.500" width="6" height="6" rx="1" fill="#121b3a"/><rect x="22.500" y="25.500" width="6" height="6" rx="1" fill="url(#${u}b)"/>`
        + `<path d="M37.500 8.500 31 19.500h4.600l-2.300 9L41 16.500h-4.800Z" fill="url(#${u}b)" stroke="#0b1228" stroke-width="1.200" stroke-linejoin="round"/>`,
    // Solitario: el as de pica sobre el paño, con el lomo asomado.
    "juego-solitario": (u) => `<defs>${lineal(`${u}a`, "#2f8a6d", "#154a3c", 0, 1)}${lineal(`${u}b`, "#fffefa", "#e6dfcd", 0, 1)}</defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/><rect x="9.500" y="9" width="19" height="27" rx="2.800" fill="#a8322b" stroke="#fbf7ec" stroke-width="1.400"/>`
        + `<rect x="18" y="12" width="21" height="30" rx="3" fill="url(#${u}b)" stroke="#5c4a34" stroke-opacity=".45" stroke-width=".7"/><path d="M28.500 18.500s7 5 7 9.300a3.500 3.500 0 0 1-6 2.500l1.200 4.200h-4.400l1.200-4.200a3.500 3.500 0 0 1-6-2.500c0-4.300 7-9.300 7-9.300Z" fill="#1a2236"/>`,
    // Garabato: una hoja con un sol a medio dibujar y el lápiz.
    "juego-garabato": (u) => `<defs>${lineal(`${u}a`, "#ffffff", "#e9eef5", 0, 1)}${lineal(`${u}b`, "#ffc65c", "#ee9a24", 1, 1)}</defs>`
        + `<rect x="5" y="6" width="38" height="36" rx="5" fill="url(#${u}a)" stroke="#9fb0c6" stroke-width=".8"/><g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.600"><circle cx="18" cy="19" r="5" stroke="#f08a24"/><path d="M18 9.500v1.600M9 19h1.600M11.600 12.600l1.200 1.200M24.400 12.600l-1.200 1.200" stroke="#f08a24"/><path d="M9.500 35.500c4-6 8-7 11-2s6 4 9-1" stroke="#2f74d0"/></g>`
        + `<path d="m41.500 13.500 4 3.600-14 16-5.200 1.800 1.200-5.300Z" fill="url(#${u}b)" stroke="#7a4a10" stroke-width=".9" stroke-linejoin="round"/><path d="m27.500 29.600 3.900 3.500-5.200 1.800Z" fill="#f7e3c0" stroke="#7a4a10" stroke-width=".8" stroke-linejoin="round"/><path d="m26.800 32.900 1.300 1.200-1.900.8Z" fill="#1d2433"/>`,
    // Bachillerato: la hoja con sus columnas y la letra que salió.
    "juego-bachillerato": (u) => `<defs>${lineal(`${u}a`, "#ffffff", "#e9eef5", 0, 1)}${lineal(`${u}b`, "#ffc65c", "#ee9a24", 0, 1)}</defs>`
        + `<rect x="5" y="10" width="38" height="33" rx="5" fill="url(#${u}a)" stroke="#9fb0c6" stroke-width=".8"/><path d="M17.700 24v19M30.300 24v19M5 30.500h38M5 37h38" stroke="#7fa8d8" stroke-width="1.100"/><g fill="none" stroke="#2f5fae" stroke-width="2" stroke-linecap="round"><path d="M8.500 27.300h5.500M21 27.300h6M33.500 27.300h4.500M8.500 33.800h4M21 33.800h5"/></g>`
        + `<rect x="13" y="3" width="22" height="20" rx="5" fill="url(#${u}b)" stroke="#7a4a10" stroke-opacity=".55" stroke-width=".8"/><path d="M20 7.500h4.600a2.800 2.800 0 0 1 0 5.600H20Zm0 5.600h5.200a2.900 2.900 0 0 1 0 5.800H20Z" fill="none" stroke="#2b1a02" stroke-width="2.200" stroke-linejoin="round"/>`,
    // Batalla naval: un barco visto desde arriba en su cuadrícula, y un tiro al lado.
    "juego-batalla-naval": (u) => `<defs>${lineal(`${u}a`, "#3a93c0", "#0f4a6e", 0, 1)}</defs><rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/><path d="M14 4v40M24 4v40M34 4v40M4 14h40M4 24h40M4 34h40" stroke="#fff" stroke-opacity=".28" stroke-width=".9"/>`
        + `<path d="M7 29c4-4.500 8-5 12-5h18c2.500 0 4 1.500 4 3v4c0 1.500-1.500 3-4 3H19c-4 0-8-.5-12-5Z" fill="#c8402f" stroke="#5e170f" stroke-width="1"/><path d="M17 26h11v6H17z" fill="#f7f4ec"/><circle cx="33.500" cy="29" r="2" fill="#f0b83c"/>`
        + `<path d="m30.500 8 1.800 3.600 3.700-1.300-1.300 3.700 3.500 2-3.900 1 .9 3.900-3.400-2-2.400 3.400-1-3.900-4 .9 2.100-3.400-3.500-2.100 4-.4-1-3.700 2.900 2.400Z" fill="#ff5a3c" stroke="#ffe08a" stroke-width="1" stroke-linejoin="round"/>`,
    // Cinco letras: tres fichas, una de cada color.
    "juego-antes-o-despues": (u) => `<defs>${lineal(`${u}a`, "#2f7d78", "#123f47", 0, 1)}${lineal(`${u}b`, "#ffc65c", "#ee9a24", 0, 1)}</defs><rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/>`
        + `<path d="M13 9v30" stroke="#dff3ef" stroke-width="2.400" stroke-linecap="round"/><g fill="#dff3ef"><circle cx="13" cy="12" r="3.400"/><circle cx="13" cy="36" r="3.400"/><path d="M20 10.200h17v3.600H20zM20 34.200h13v3.600H20z"/></g>`
        + `<rect x="9" y="17.500" width="32" height="13" rx="3.500" fill="url(#${u}b)" stroke="#7a4a10" stroke-opacity=".55" stroke-width=".8"/><path d="M15 22h20M15 26h12" stroke="#2b1a02" stroke-width="2.200" stroke-linecap="round"/>`,
    "juego-cinco-letras": (u) => `<defs>${lineal(`${u}a`, "#2f4a80", "#17233f", 0, 1)}</defs><rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/>`
        + `<rect x="8" y="9" width="14.500" height="14.500" rx="3" fill="#2f9e6b"/><rect x="25.500" y="9" width="14.500" height="14.500" rx="3" fill="#e0a526"/><rect x="8" y="25.500" width="14.500" height="14.500" rx="3" fill="#5d6b83"/><rect x="25.500" y="25.500" width="14.500" height="14.500" rx="3" fill="#f1dfbd"/>`
        + `<g fill="none" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="m11.700 20 3.500-8 3.500 8M13 17.500h4.500" stroke="#fff"/><path d="M29.500 20v-8l6.500 8v-8M30.500 10.300c1-.8 2 .6 3.500-.3" stroke="#231700" stroke-width="1.900"/><path d="M19 30.200a4 4 0 1 0 0 5" stroke="#fff"/><path d="M36 29h-6v8h6M30 33h4.500" stroke="#2b2113"/></g>`,
    "juego-taca-taca": (u) => `<defs>${lineal(`${u}a`, "#3fae6b", "#1c7a45", 0, 1)}${lineal(`${u}b`, "#eef2f7", "#8b96a6", 0, 1)}</defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/><path d="M24 4v40" stroke="#fff" stroke-opacity=".5" stroke-width="1.6"/><circle cx="24" cy="24" r="8.5" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.6"/>`
        + `<rect x="1.5" y="17" width="45" height="4" rx="2" fill="url(#${u}b)"/><rect x="1.5" y="14.8" width="7" height="8.4" rx="2.4" fill="#1b2230"/>`
        + `<circle cx="24" cy="9.6" r="4.6" fill="#e9b08c"/><path d="M19.3 9.4a4.7 4.7 0 0 1 9.4 0c-2.6-1.6-6.8-1.6-9.4 0Z" fill="#2a1a12"/><path d="M17.4 17.4c0-2.2 2.6-3.4 6.6-3.4s6.6 1.2 6.6 3.4V27H17.4Z" fill="#12a594"/><path d="M18.2 27h11.6l-.9 5.4h-9.8Z" fill="#f4f6f9"/><path d="M19.6 32.4h8.8l-.6 5.8h-7.6Z" fill="#12a594"/><rect x="18.6" y="37.6" width="10.8" height="3.8" rx="1.5" fill="#1b2230"/>`
        + `<circle cx="36.6" cy="37" r="4" fill="#fff6dc"/><path d="M33.2 35.4c2.2 1 4.6 1 6.8 0" stroke="#d8743c" stroke-width="1.5" fill="none"/>`,
    "juego-pichanga": (u) => `<defs>${lineal(`${u}a`, "#3a4358", "#161c2a", 1, 1)}</defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/>`
        + `<path d="M4 24h40" stroke="#eaf2fb" stroke-opacity=".75" stroke-width="1.6"/><circle cx="24" cy="24" r="11.5" fill="none" stroke="#eaf2fb" stroke-opacity=".75" stroke-width="1.6"/><path d="M15 4.5v5.6h18V4.5M15 43.5v-5.6h18v5.6" fill="none" stroke="#eaf2fb" stroke-opacity=".75" stroke-width="1.6"/>`
        + `<circle cx="24" cy="24" r="7" fill="#fff"/><path d="m24 20.6 3.2 2.4-1.2 3.7h-4l-1.2-3.7Z" fill="#161c2a"/><path d="M24 17v3.6M30.7 22l-3.5 1M28.1 29.7l-2.1-3M19.9 29.7l2.1-3M17.3 22l3.5 1" stroke="#161c2a" stroke-width="1.3"/>`
        + `<circle cx="12.5" cy="33.5" r="3.4" fill="#17b8a6"/><circle cx="35.5" cy="14.5" r="3.4" fill="#f2643d"/>`
        + `<rect x="4.5" y="4.5" width="39" height="39" rx="8.5" fill="none" stroke="#fff" stroke-opacity=".12"/>`,

    // Empalme: un volantín y un farol de noche, unidos por el cobre encendido.
    "juego-empalme": (u) => `<defs>${lineal(`${u}a`, "#1b3a63", "#070b14", 1, 1)}</defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/>`
        + `<path d="M31 17 16 33" stroke="#ff9a3d" stroke-opacity=".4" stroke-width="6" stroke-linecap="round"/><path d="M31 17 16 33" stroke="#ffd29b" stroke-width="2" stroke-linecap="round"/>`
        + `<path d="M31 7.5 39 17l-8 9.5L23 17Z" fill="#e5383b"/><path d="M31 7.5 39 17H23Z" fill="#2667d9"/><path d="M31 7.5v19M23 17h16" stroke="#fff" stroke-opacity=".8" stroke-width="1.1"/><path d="M31 26.5q3.4 3.2 0 6.2t0 6" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.3"/>`
        + `<circle cx="16" cy="33" r="5.6" fill="#fff4d6" stroke="#ffd27a" stroke-width="1.4"/><path d="m17.2 28.9-3.9 4.9h2.2l-.8 3.6 3.9-4.9h-2.2Z" fill="#7a3b00"/>`
        + `<rect x="4.5" y="4.5" width="39" height="39" rx="8.5" fill="none" stroke="#fff" stroke-opacity=".12"/>`,

    // ¿Me deja en la esquina?: dos líneas que se cruzan y un colectivo.
    "juego-colectivo": (u) => `<defs>${lineal(`${u}a`, "#1d3557", "#0b1526", 1, 1)}</defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/>`
        + `<path d="M9 15h30" stroke="#2dd4bf" stroke-width="3.2" stroke-linecap="round"/><path d="M33 8v32" stroke="#fbbf24" stroke-width="3.2" stroke-linecap="round" stroke-dasharray=".1 5"/>`
        + `<rect x="29" y="11" width="8" height="8" rx="2" fill="#0b1526" stroke="#e8eff9" stroke-width="1.8"/>`
        + `<path d="M8.5 35v-5q0-2 2-2h2.6l4.2-5.6h8.2l4.4 5.6h.6q2 0 2 2v5Z" fill="#fbbf24" stroke="#0b1220" stroke-width="1"/><path d="M16.2 28l2.4-3.4h2.7V28Zm6.8 0v-3.4h1.6l2.5 3.4Z" fill="#0b1526"/><circle cx="14.6" cy="35.4" r="3.2" fill="#0b1220" stroke="#e8eff9" stroke-width="1.2"/><circle cx="26.6" cy="35.4" r="3.2" fill="#0b1220" stroke="#e8eff9" stroke-width="1.2"/>`
        + `<rect x="4.5" y="4.5" width="39" height="39" rx="8.5" fill="none" stroke="#fff" stroke-opacity=".12"/>`,

    // Reversi: paño verde con discos negros y blancos en diagonal.
    "juego-reversi": (u) => `<defs>${lineal(`${u}a`, "#15803d", "#14532d", 1, 1)}</defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/>`
        + `<path d="M17.3 6v36M30.7 6v36M6 17.3h36M6 30.7h36" stroke="#052e16" stroke-opacity=".6" stroke-width="1.2"/>`
        + [[0, 0, 1], [1, 0, 0], [0, 1, 0], [1, 1, 1], [2, 1, 0], [1, 2, 0], [2, 2, 1]]
            .map(([c, f, negra]) => `<circle cx="${10.6 + c * 13.4}" cy="${10.6 + f * 13.4}" r="5.2" fill="${negra ? "#0b0f17" : "#f8fafc"}" stroke="#000" stroke-opacity=".3"/>`).join("")
        + `<rect x="4.5" y="4.5" width="39" height="39" rx="8.5" fill="none" stroke="#fff" stroke-opacity=".12"/>`,

    "juego-hypersomnia": (u) => `<defs>${lineal(`${u}a`, "#1e293b", "#020617", 1, 1)}<radialGradient id="${u}b"><stop offset=".55" stop-color="#22d3ee" stop-opacity="0"/><stop offset=".8" stop-color="#22d3ee" stop-opacity=".55"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></radialGradient></defs>`
        + `<rect x="4" y="4" width="40" height="40" rx="9" fill="url(#${u}a)"/>`
        + `<circle cx="24" cy="24" r="15" fill="url(#${u}b)"/><circle cx="24" cy="24" r="10.5" fill="none" stroke="#67e8f9" stroke-width="2.2"/>`
        + `<path d="M24 17.5v4M24 26.5v4M17.5 24h4M26.5 24h4" stroke="#f8fafc" stroke-width="2" stroke-linecap="round"/>`
        + `<rect x="4.5" y="4.5" width="39" height="39" rx="8.5" fill="none" stroke="#fff" stroke-opacity=".12"/>`,

    // Explorador: la carpeta con la franja de una ventana.
    explorador: (u) => carpeta(u, `<rect x="4" y="30.5" width="40" height="9.5" rx="3.5" fill="url(#${u}c)"/><defs>${lineal(`${u}c`, "#2dd4bf", "#0f766e")}</defs><path d="M10 35.2h10" stroke="#ecfeff" stroke-width="2" stroke-linecap="round"/>`),

    // Escritorio: la pantalla con dos íconos, sobre su pie.
    escritorio: (u) => `<defs>${lineal(`${u}a`, "#5eead4", "#0e7490", 1, 1)}${lineal(`${u}b`, "#e2e8f0", "#94a3b8")}</defs>`
        + `<path d="M20.5 35h7l1.4 4.6h-9.8Z" fill="url(#${u}b)"/><rect x="14" y="39" width="20" height="3" rx="1.5" fill="url(#${u}b)"/>`
        + `<rect x="4" y="7" width="40" height="28.5" rx="4" fill="url(#${u}a)"/>`
        + `<path d="M7.6 10.6h32.8" stroke="#fff" stroke-opacity=".5" stroke-width="1.1" stroke-linecap="round"/>`
        + `<rect x="9" y="15" width="6" height="6" rx="1.5" fill="#ecfeff" fill-opacity=".9"/><rect x="9" y="24" width="6" height="6" rx="1.5" fill="#ecfeff" fill-opacity=".6"/>`,

    correo: (u) => `<defs>${lineal(`${u}a`, "#5eead4", "#0e7490", 1, 1)}${lineal(`${u}b`, "#ffffff", "#d9f7f2")}</defs>`
        + `<rect x="4" y="10" width="40" height="29" rx="5" fill="url(#${u}a)"/>`
        + `<path d="M5.5 36.5 19 24.8M42.5 36.5 29 24.8" stroke="#0b5563" stroke-opacity=".35" stroke-width="1.6" stroke-linecap="round"/>`
        + `<path d="M6.5 13.2 22 25.6a3.2 3.2 0 0 0 4 0l15.5-12.4" fill="none" stroke="url(#${u}b)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,

    noticias: (u) => `<defs>${lineal(`${u}a`, "#fb923c", "#e11d48", 1, 0)}${lineal(`${u}b`, "#93c5fd", "#6366f1", 1, 1)}</defs>`
        + `<rect x="7" y="6" width="34" height="37" rx="4" fill="#f8fafc"/><rect x="7" y="6" width="34" height="37" rx="4" fill="none" stroke="#0f172a" stroke-opacity=".12"/>`
        + `<path d="M11 6h26a4 4 0 0 1 4 4v4H7v-4a4 4 0 0 1 4-4Z" fill="url(#${u}a)"/>`
        + `<rect x="12" y="19" width="24" height="2.6" rx="1.3" fill="#334155"/>`
        + `<rect x="12" y="25" width="10" height="10" rx="1.8" fill="url(#${u}b)"/>`
        + `<rect x="25" y="25.4" width="11" height="2.2" rx="1.1" fill="#94a3b8"/><rect x="25" y="29.4" width="11" height="2.2" rx="1.1" fill="#94a3b8"/><rect x="25" y="33.4" width="7" height="2.2" rx="1.1" fill="#94a3b8"/>`
        + `<rect x="12" y="38" width="20" height="1.8" rx=".9" fill="#cbd5e1"/>`,

    fotos: (u) => `<defs>${lineal(`${u}a`, "#7dd3fc", "#c4b5fd")}${lineal(`${u}b`, "#2dd4bf", "#0f766e")}</defs>`
        + `<rect x="4" y="7" width="40" height="34" rx="6" fill="url(#${u}a)"/>`
        + `<circle cx="33" cy="17" r="4" fill="#fef3c7"/>`
        + `<path d="M4 33.5 15.5 21.5a2 2 0 0 1 2.9 0L28 31.5l4.2-4.3a2 2 0 0 1 2.9 0L44 36v-1V35a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6Z" fill="url(#${u}b)"/>`
        + `<rect x="4.5" y="7.5" width="39" height="33" rx="5.5" fill="none" stroke="#fff" stroke-opacity=".35"/>`,

    imagen: (u) => DIBUJOS.fotos(u),

    // El engranaje se agranda un poco desde su centro: de otro modo se ve más chico que los demás.
    configuracion: (u) => `<defs>${lineal(`${u}a`, "#cbd5e1", "#64748b", 1, 1)}${lineal(`${u}b`, "#5eead4", "#0f766e", 1, 1)}</defs>`
        + `<g transform="translate(24 24) scale(1.17) translate(-24 -26.7)">`
        + `<path d="M21.4 4.8h5.2l1.1 5.3a14.5 14.5 0 0 1 3.9 2.3l5.1-1.7 2.6 4.5-4 3.6a14.5 14.5 0 0 1 0 4.5l4 3.6-2.6 4.5-5.1-1.7a14.5 14.5 0 0 1-3.9 2.3l-1.1 5.3h-5.2l-1.1-5.3a14.5 14.5 0 0 1-3.9-2.3l-5.1 1.7-2.6-4.5 4-3.6a14.5 14.5 0 0 1 0-4.5l-4-3.6 2.6-4.5 5.1 1.7a14.5 14.5 0 0 1 3.9-2.3Z" transform="translate(0 4.5)" fill="url(#${u}a)"/>`
        + `<circle cx="24" cy="26.7" r="6.6" fill="url(#${u}b)"/><circle cx="24" cy="26.7" r="2.6" fill="#f0fdfa"/></g>`,

    documento: (u) => `<defs>${lineal(`${u}a`, "#ffffff", "#e2e8f0")}</defs>`
        + `<path d="M11 4h18l10 10v27a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" fill="url(#${u}a)" stroke="#0f172a" stroke-opacity=".14"/>`
        + `<path d="M29 4v7a3 3 0 0 0 3 3h7" fill="#cbd5e1"/>`
        + `<rect x="13" y="20" width="20" height="2.4" rx="1.2" fill="#0d9488"/><rect x="13" y="26" width="20" height="2.2" rx="1.1" fill="#94a3b8"/><rect x="13" y="31" width="20" height="2.2" rx="1.1" fill="#94a3b8"/><rect x="13" y="36" width="13" height="2.2" rx="1.1" fill="#94a3b8"/>`,

    grafico: (u) => `<defs>${lineal(`${u}a`, "#5eead4", "#0d9488")}${lineal(`${u}b`, "#93c5fd", "#3b82f6")}${lineal(`${u}c`, "#c4b5fd", "#7c3aed")}</defs>`
        + `<rect x="5" y="6" width="38" height="36" rx="5" fill="#f8fafc" stroke="#0f172a" stroke-opacity=".12"/>`
        + `<rect x="11" y="25" width="6" height="11" rx="1.6" fill="url(#${u}b)"/><rect x="21" y="18" width="6" height="18" rx="1.6" fill="url(#${u}a)"/><rect x="31" y="12" width="6" height="24" rx="1.6" fill="url(#${u}c)"/>`
        + `<path d="M10 37.5h28" stroke="#94a3b8" stroke-width="1.4" stroke-linecap="round"/>`,

    perfil: (u) => `<defs>${lineal(`${u}a`, "#e0f2fe", "#bae6fd")}${lineal(`${u}b`, "#2dd4bf", "#0f766e", 1, 1)}</defs>`
        + `<rect x="4" y="8" width="40" height="32" rx="5" fill="url(#${u}a)"/><rect x="4.5" y="8.5" width="39" height="31" rx="4.5" fill="none" stroke="#0c4a6e" stroke-opacity=".15"/>`
        + `<circle cx="16.5" cy="22" r="7" fill="url(#${u}b)"/><circle cx="16.5" cy="20" r="2.8" fill="#f0fdfa"/><path d="M11.8 27.2a5.4 5.4 0 0 1 9.4 0" fill="#f0fdfa"/>`
        + `<rect x="27" y="17" width="12" height="2.6" rx="1.3" fill="#0c4a6e" fill-opacity=".75"/><rect x="27" y="22.4" width="10" height="2.2" rx="1.1" fill="#0c4a6e" fill-opacity=".35"/><rect x="27" y="27.2" width="8" height="2.2" rx="1.1" fill="#0c4a6e" fill-opacity=".35"/>`
        + `<rect x="10" y="33" width="28" height="2" rx="1" fill="#0c4a6e" fill-opacity=".2"/>`,

    plano: (u) => `<defs>${lineal(`${u}a`, "#3b82f6", "#1e3a8a", 1, 1)}<pattern id="${u}p" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M4 0H0V4" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/></pattern></defs>`
        + `<rect x="5" y="6" width="38" height="36" rx="5" fill="url(#${u}a)"/><rect x="5" y="6" width="38" height="36" rx="5" fill="url(#${u}p)"/>`
        + `<path d="M19.5 18.5 13 24l6.5 5.5M28.5 18.5 35 24l-6.5 5.5M26 16.5l-4 15" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,

    enlace: (u) => `<defs>${lineal(`${u}a`, "#5eead4", "#2563eb", 1, 1)}</defs>`
        + `<circle cx="24" cy="24" r="18" fill="url(#${u}a)"/>`
        + `<path d="M6 24h36M24 6c5 5 7 11 7 18s-2 13-7 18c-5-5-7-11-7-18s2-13 7-18Z" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="1.8"/>`,

    widgets: (u) => `<defs>${lineal(`${u}a`, "#5eead4", "#0d9488")}${lineal(`${u}b`, "#93c5fd", "#3b82f6")}${lineal(`${u}c`, "#fcd34d", "#f59e0b")}${lineal(`${u}d`, "#c4b5fd", "#7c3aed")}</defs>`
        + `<rect x="6" y="6" width="16.5" height="16.5" rx="4.5" fill="url(#${u}a)"/><rect x="25.5" y="6" width="16.5" height="16.5" rx="4.5" fill="url(#${u}b)"/>`
        + `<rect x="6" y="25.5" width="16.5" height="16.5" rx="4.5" fill="url(#${u}c)"/><rect x="25.5" y="25.5" width="16.5" height="16.5" rx="4.5" fill="url(#${u}d)"/>`,
};

/** La flechita de los accesos directos, abajo a la izquierda. */
export const FLECHA_ACCESO = `<rect x="2" y="32" width="14" height="14" rx="3" fill="#f8fafc" stroke="#0f172a" stroke-opacity=".25"/><path d="M6.5 41.5l5-5M8 36.5h3.5V40" fill="none" stroke="#2563eb" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
