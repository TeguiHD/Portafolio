/**
 * Un tablero para dos personas, sin DOM: lo que viaja cuando juegan por enlace y cómo se nombra a cada quien.
 *
 * Cada mensaje lleva la partida entera (quién abrió y todas las jugadas), así uno perdido, repetido o desordenado no la rompe,
 * y quien recarga la recupera del otro lado. El puesto 0 creó la sala y abre las partidas; se juega siempre por turnos.
 */
export type Contra = "bot" | "duo" | "enlace";
export type Lado = 0 | 1;
export interface Comun {
    /** El número de la partida: cada una que se abre es mayor que la anterior. */
    n: number;
    /** El puesto que hizo la primera jugada. */
    abre: Lado;
    /** La variante del juego («infinito» en el Gato), o nada. */
    modo: string;
    /** El puesto que se rindió. */
    rinde: Lado | null;
    /** Cada jugada como texto corto («e2e4», «12-19»). */
    jugadas: string[];
}
/** El servidor de salas corta los mensajes de más de 4096. */
export const LARGO_MAX = 4000;
const JUGADA = /^-?[a-z0-9][a-z0-9-]{0,60}$/, MODO = /^[a-z]{0,16}$/;
export const otroLado = (q: Lado): Lado => (q === 0 ? 1 : 0);
export const turnoDe = (e: Pick<Comun, "abre" | "jugadas">): Lado => ((e.abre + e.jugadas.length) % 2) as Lado;

export const empacar = (e: Comun): string => JSON.stringify([e.n, e.abre, e.modo, e.rinde ?? -1, e.jugadas.join(" ")]);
/** Todo lo que llega del otro equipo se revisa antes de usarlo. Si las jugadas valen lo dice cada juego. */
export function desempacar(t: string): Comun | null {
    if (t.length > LARGO_MAX) return null;
    let a: unknown;
    try { a = JSON.parse(t); } catch { return null; }
    if (!Array.isArray(a) || a.length !== 5) return null;
    const [n, abre, modo, rinde, lista] = a as unknown[];
    if (!Number.isSafeInteger(n) || (n as number) < 1 || (abre !== 0 && abre !== 1) || typeof modo !== "string" || !MODO.test(modo)) return null;
    if ((rinde !== -1 && rinde !== 0 && rinde !== 1) || typeof lista !== "string") return null;
    const jugadas = lista ? lista.split(" ") : [];
    return jugadas.every((j) => JUGADA.test(j)) ? { n: n as number, abre, modo, rinde: rinde === -1 ? null : rinde, jugadas } : null;
}

const igualHasta = (a: string[], b: string[], k: number) => { for (let i = 0; i < k; i++) if (a[i] !== b[i]) return false; return true; };
/**
 * Mi partida frente a la que llegó: qué queda aquí y si al otro lado le falta algo de lo mío. Nadie puede jugar por el otro:
 * de una partida que ya sigo solo acepto la jugada del rival, y en su turno.
 */
export function fundir(mia: Comun | null, suya: Comun, yo: Lado): { queda: Comun; leFalta: boolean } {
    if (!mia || suya.n > mia.n) return { queda: suya, leFalta: false };
    if (suya.n < mia.n) return { queda: mia, leFalta: true };
    const corta = Math.min(mia.jugadas.length, suya.jugadas.length);
    // Si las dos historias no calzan, vale la de quien creó la sala.
    if (suya.abre !== mia.abre || suya.modo !== mia.modo || !igualHasta(mia.jugadas, suya.jugadas, corta)) return yo === 0 ? { queda: mia, leFalta: true } : { queda: suya, leFalta: false };
    let queda = mia;
    if (suya.jugadas.length > mia.jugadas.length) {
        const una = suya.jugadas.length === mia.jugadas.length + 1 && turnoDe(mia) !== yo && mia.rinde === null;
        if (una || yo === 1) queda = { ...mia, jugadas: suya.jugadas };
    }
    const el = otroLado(yo);
    if (suya.rinde === el && queda.rinde === null) queda = { ...queda, rinde: el };
    return { queda, leFalta: queda.jugadas.length > suya.jugadas.length || (queda.rinde !== null && suya.rinde === null) };
}

/** Cómo se nombra a cada puesto. De a dos se puede decir por el color: «las blancas». */
export function voz(contra: Contra, yo: Lado, duo: readonly [string, string] = ["el jugador 1", "el jugador 2"]) {
    const mio = (q: Lado) => contra !== "duo" && q === yo;
    const quien = (q: Lado) => (contra === "duo" ? duo[q] : mio(q) ? "tú" : contra === "bot" ? "el bot" : "tu rival");
    const varios = (q: Lado) => contra === "duo" && /^l[ao]s /.test(duo[q]);
    const inicial = (t: string) => t[0]!.toUpperCase() + t.slice(1);
    return {
        mio, quien,
        /** hace(q, "Juegas", "juega", "juegan") → «Juegas», «El bot juega», «Las blancas juegan». */
        hace: (q: Lado, tu: string, uno: string, mas: string) => (mio(q) ? tu : `${inicial(quien(q))} ${varios(q) ? mas : uno}`),
        gana: (q: Lado) => (mio(q) ? "Ganaste" : `${varios(q) ? "Ganaron" : "Ganó"} ${quien(q)}`),
        turno: (q: Lado) => (mio(q) ? "Te toca." : contra === "bot" ? "El bot está pensando" : contra === "enlace" ? "Le toca a tu rival" : `${varios(q) ? "Juegan" : "Juega"} ${quien(q)}.`),
        /** «tuya», «del bot», «de las blancas». */
        de: (q: Lado, tuya: string) => (mio(q) ? tuya : contra === "bot" ? "del bot" : contra === "enlace" ? "de tu rival" : `de ${quien(q)}`.replace("de el ", "del ")),
    };
}
export type Voz = ReturnType<typeof voz>;
