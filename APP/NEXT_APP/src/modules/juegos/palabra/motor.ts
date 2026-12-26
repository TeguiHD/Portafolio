import { azarCon, barajar, semillaDe } from "../comun/azar";
import { plana } from "../comun/letras";
import { turnoDelDia } from "../comun/racha";
import { CHILENAS, COMUNES, TAMBIEN } from "./respuestas";
import { VALIDAS } from "./validas";

/** Cinco letras: adivinar una palabra en seis intentos. Cada letra dice si está, y si está en su lugar. Sin DOM. */
export const INTENTOS = 6, LARGO = 5;
export type Modo = "dia" | "libre" | "chilenas";
/** 2: en su lugar. 1: está, pero en otro. 0: no está (o ya no queda otra igual). */
export type Marca = 0 | 1 | 2;

export { plana };
export const FILAS = ["qwertyuiop", "asdfghjklñ", "zxcvbnm"] as const;

const chilenas = Object.keys(CHILENAS);
/** Cada respuesta como se escribe, por su forma sin tildes. */
const ESCRITA = new Map([...COMUNES, ...chilenas].map((p) => [plana(p), p]));
export const RESPUESTAS: readonly string[] = [...ESCRITA.keys()];
const DE_AQUI = chilenas.map(plana);
export const escrita = (p: string) => ESCRITA.get(p) ?? p;
export const significa = (p: string): string | null => CHILENAS[escrita(p)] ?? null;

let aceptadas: Set<string> | null = null;
export function esPalabra(p: string): boolean {
    if (!aceptadas) {
        aceptadas = new Set([...RESPUESTAS, ...TAMBIEN.split(" ").map(plana)]);
        for (const g of VALIDAS.split(" ")) for (let i = 2; i < g.length; i += 3) aceptadas.add(g.slice(0, 2) + g.slice(i, i + 3));
    }
    return aceptadas.has(p);
}

/** Primero las que están en su lugar; después, cada letra que sobra se marca solo tantas veces como quede en la palabra. */
export function marcar(intento: string, meta: string): Marca[] {
    const m: Marca[] = [0, 0, 0, 0, 0], quedan = new Map<string, number>();
    for (let i = 0; i < LARGO; i++) if (intento[i] === meta[i]) m[i] = 2; else quedan.set(meta[i]!, (quedan.get(meta[i]!) ?? 0) + 1);
    for (let i = 0; i < LARGO; i++) { const n = quedan.get(intento[i]!) ?? 0; if (m[i] !== 2 && n) { m[i] = 1; quedan.set(intento[i]!, n - 1); } }
    return m;
}
/** Lo mejor que se sabe de cada letra probada, para pintar el teclado. */
export function teclas(intentos: readonly string[], meta: string): Map<string, Marca> {
    const t = new Map<string, Marca>();
    for (const p of intentos) marcar(p, meta).forEach((m, i) => { const l = p[i]!; if (!t.has(l) || t.get(l)! < m) t.set(l, m); });
    return t;
}

export function delDia(fecha: string): string {
    const orden = barajar([...RESPUESTAS], azarCon(semillaDe("cinco letras del día")));
    return orden[turnoDelDia(fecha, orden.length)]!;
}
export function alAzar(modo: Modo, azar: () => number, menos = ""): string {
    const l = (modo === "chilenas" ? DE_AQUI : RESPUESTAS).filter((p) => p !== menos);
    return l[Math.floor(azar() * l.length)]!;
}
/** Una letra que todavía no se ubica, para la pista: su lugar, o −1 si ya están todas. */
export function pistaDe(intentos: readonly string[], meta: string): number {
    const vistas = new Set(intentos.flatMap((p) => marcar(p, meta).flatMap((m, i) => (m === 2 ? [i] : []))));
    const faltan = [0, 1, 2, 3, 4].filter((i) => !vistas.has(i)), nuevas = faltan.filter((i) => !intentos.some((p) => p.includes(meta[i]!)));
    return nuevas[0] ?? faltan[0] ?? -1;
}

const DICE: Record<Marca, string> = { 2: "en su lugar", 1: "está en otro lugar", 0: "no está" };
/** Para quien no ve los colores: «c en su lugar, a no está…». */
export const leer = (intento: string, meta: string) => marcar(intento, meta).map((m, i) => `${intento[i]} ${DICE[m]}`).join(", ");
export function compartir(fecha: string, meta: string, intentos: readonly string[], conPista: boolean): string {
    const [a, m, d] = fecha.split("-"), gano = intentos.at(-1) === meta;
    return [`Cinco letras del ${d}-${m}-${a}: ${gano ? intentos.length : "no la encontré, en"} ${gano ? "de " : ""}${INTENTOS}${conPista ? ", con pista" : ""}`, ...intentos.map((p) => marcar(p, meta).map((x) => (x === 2 ? "🟩" : x === 1 ? "🟨" : "⬜")).join("")), "https://devnico.cl/juegos/cinco-letras"].join("\n");
}
