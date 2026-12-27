import { plana } from "../comun/letras";

/**
 * Bachillerato: sale una letra y cada persona llena seis casillas con palabras que empiecen con ella. Quien termina grita ¡Basta! y al
 * resto le quedan ocho segundos. Después se revisan entre todos. Lleva la partida quien creó la sala, o el propio equipo contra el
 * bot; los demás reciben la foto (red.ts). Sin DOM.
 */
export const CATEGORIAS = [
    { id: "nombre", nombre: "Nombre", pista: "de persona" }, { id: "lugar", nombre: "Lugar", pista: "país, ciudad, pueblo" }, { id: "animal", nombre: "Animal", pista: "de cualquier tipo" },
    { id: "comida", nombre: "Comida", pista: "para comer o tomar" }, { id: "cosa", nombre: "Cosa", pista: "un objeto" }, { id: "oficio", nombre: "Oficio", pista: "en qué se trabaja" },
] as const;
export type Categoria = (typeof CATEGORIAS)[number]["id"];
/** Las que tienen palabras en las seis: sin H, I, K, Ñ, Q, U, W, X, Y ni Z. */
export const LETRAS = "ABCDEFGJLMNOPRSTV";
export type Ritmo = "tranquilo" | "normal" | "rapido";
export const RITMOS: Record<Ritmo, number> = { tranquilo: 120_000, normal: 80_000, rapido: 50_000 };
export const MAX = 8, RONDAS = 5, CASILLAS = CATEGORIAS.length, SORTEA_MS = 2600, BASTA_MS = 8000, RECOGE_MS = 3000, REVISA_MS = 75_000, LARGO = 18;
export type Fase = "sortea" | "escribe" | "basta" | "recoge" | "revisa" | "fin";
export type Hoja = string[];
export interface Partida {
    fase: Fase; queda: number; ritmo: number; ronda: number; rondas: number;
    letra: string; salieron: string;
    /** Los puestos de quienes juegan, y de cada uno: sus puntos, lo que ganó en la ronda, su hoja y qué respuestas cree que no valen. */
    gente: number[]; puntos: number[]; gano: number[]; hojas: (Hoja | null)[]; objeta: number[][];
    /** Quién gritó ¡Basta!, o −1. */
    basta: number;
    /** Quiénes ya terminaron de revisar. */
    listos: number[];
}
type Azar = () => number;

/** Lo que alguien escribe: letras, espacios, guion y apóstrofo. */
export const limpiar = (t: string) => t.normalize("NFC").replace(/[^\p{L} '’-]/gu, "").replace(/\s+/g, " ").trimStart().slice(0, LARGO);
const pelada = (t: string) => plana(t).replace(/[^a-zñ]/g, "");
/** ¿Empieza con la letra y es más que ella? */
export const empieza = (t: string, letra: string) => { const p = pelada(t); return p.length > 1 && p[0] === letra.toLowerCase(); };
export const completa = (h: Hoja, letra: string) => h.length === CASILLAS && h.every((t) => empieza(t, letra));
/** Una respuesta, como número: de quién es y en qué casilla va. */
export const casilla = (puesto: number, c: number) => puesto * CASILLAS + c;

export function sortear(salieron: string, azar: Azar): string {
    const libres = [...LETRAS].filter((l) => !salieron.includes(l)), de = libres.length ? libres : [...LETRAS];
    return de[Math.floor(azar() * de.length)]!;
}
function rondaNueva(p: Partida, azar: Azar): Partida {
    const letra = sortear(p.salieron, azar);
    return { ...p, fase: "sortea", queda: SORTEA_MS, ronda: p.ronda + 1, letra, salieron: p.salieron + letra, gano: p.gente.map(() => 0), hojas: p.gente.map(() => null), objeta: p.gente.map(() => []), basta: -1, listos: [] };
}
export const empezar = (gente: readonly number[], ritmo: Ritmo, azar: Azar, rondas = RONDAS): Partida => rondaNueva({ fase: "sortea", queda: 0, ritmo: RITMOS[ritmo], ronda: 0, rondas, letra: "", salieron: "", gente: [...gente], puntos: gente.map(() => 0), gano: [], hojas: [], objeta: [], basta: -1, listos: [] }, azar);

/** Alguien terminó: al resto le quedan ocho segundos, o menos si ya se acababa. */
export const gritar = (p: Partida, puesto: number): Partida => (p.fase === "escribe" && p.gente.includes(puesto) ? { ...p, fase: "basta", basta: puesto, queda: Math.min(p.queda, BASTA_MS) } : p);

/** ¿La sacaron? Cae si más de la mitad de los demás dice que no vale. */
export function cae(p: Partida, puesto: number, c: number): boolean {
    const n = casilla(puesto, c), otros = p.gente.length - 1;
    return p.objeta.reduce((s, l, i) => s + +(p.gente[i] !== puesto && l.includes(n)), 0) * 2 > otros;
}
/** Diez si nadie más la puso, cinco si se repite, cero si está vacía, no empieza con la letra o la sacaron. */
export function valores(p: Partida): number[][] {
    const vale = p.gente.map((g, i) => CATEGORIAS.map((_, c) => { const t = p.hojas[i]?.[c] ?? ""; return empieza(t, p.letra) && !cae(p, g, c) ? pelada(t) : ""; }));
    return vale.map((h) => h.map((t, c) => (!t ? 0 : vale.filter((o) => o[c] === t).length > 1 ? 5 : 10)));
}
const anotar = (p: Partida): Partida => ({ ...p, gano: valores(p).map((h) => h.reduce((a, b) => a + b, 0)) });
const revisar = (p: Partida): Partida => anotar({ ...p, fase: "revisa", queda: REVISA_MS, hojas: p.hojas.map((h) => h ?? CATEGORIAS.map(() => "")) });

/** Llega la hoja de alguien. Con todas las de quienes están, se empieza a revisar sin esperar. */
export function entregar(p: Partida, puesto: number, hoja: Hoja, estan: readonly number[] = p.gente): Partida {
    const i = p.gente.indexOf(puesto); if (p.fase !== "recoge" || i < 0 || p.hojas[i]) return p;
    const hojas = p.hojas.map((h, k) => (k === i ? CATEGORIAS.map((_, c) => limpiar(hoja[c] ?? "").trim()) : h)), q = { ...p, hojas };
    return p.gente.every((g, k) => hojas[k] || !estan.includes(g)) ? revisar(q) : q;
}
/** Todo lo que alguien cree que no vale, de una vez, y si ya terminó de mirar. Las suyas no las puede sacar. */
export function opinar(p: Partida, puesto: number, no: readonly number[], listo: boolean): Partida {
    const i = p.gente.indexOf(puesto); if (p.fase !== "revisa" || i < 0) return p;
    const mias = [...new Set(no)].filter((n) => Math.floor(n / CASILLAS) !== puesto && p.gente.includes(Math.floor(n / CASILLAS))).sort((a, b) => a - b);
    return anotar({ ...p, objeta: p.objeta.map((l, k) => (k === i ? mias : l)), listos: listo ? [...p.listos.filter((g) => g !== puesto), puesto] : p.listos.filter((g) => g !== puesto) });
}
export function siguiente(p: Partida, azar: Azar): Partida {
    const q = { ...p, puntos: p.puntos.map((v, i) => v + p.gano[i]!) };
    return p.ronda >= p.rondas ? { ...q, fase: "fin", queda: 0 } : rondaNueva(q, azar);
}
export function pasar(p: Partida, dt: number, azar: Azar, estan: readonly number[] = p.gente): Partida {
    if (p.fase === "fin") return p;
    if (p.fase === "revisa" && p.gente.every((g) => p.listos.includes(g) || !estan.includes(g))) return siguiente(p, azar);
    const queda = Math.max(0, p.queda - dt); if (queda > 0) return { ...p, queda };
    if (p.fase === "sortea") return { ...p, fase: "escribe", queda: p.ritmo };
    if (p.fase === "escribe" || p.fase === "basta") return { ...p, fase: "recoge", queda: RECOGE_MS };
    return p.fase === "recoge" ? revisar(p) : siguiente(p, azar);
}
/** Quien llega a media partida entra con cero; quien se va conserva sus puntos y no frena a nadie. */
export function sumarse(p: Partida, estan: readonly number[]): Partida {
    const nuevos = p.fase === "fin" ? [] : estan.filter((g) => !p.gente.includes(g)); if (!nuevos.length) return p; const de = <T,>(v: T) => nuevos.map(() => v), revisando = p.fase === "revisa";
    return { ...p, gente: [...p.gente, ...nuevos], puntos: [...p.puntos, ...de(0)], gano: [...p.gano, ...de(0)], hojas: [...p.hojas, ...de(revisando ? CATEGORIAS.map(() => "") : null)], objeta: [...p.objeta, ...nuevos.map(() => [])], listos: revisando ? [...p.listos, ...nuevos] : p.listos };
}
export const ganadores = (p: Pick<Partida, "gente" | "puntos">) => { const m = Math.max(...p.puntos); return m > 0 ? p.gente.filter((_, i) => p.puntos[i] === m) : []; };
