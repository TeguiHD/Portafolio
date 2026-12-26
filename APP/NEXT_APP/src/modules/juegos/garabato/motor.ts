import { plana } from "../comun/letras";

/**
 * Garabato: uno dibuja y los demás adivinan. Quien creó la sala lleva la partida con estas reglas; los demás reciben la foto (red.ts).
 * Cada quien dibuja una vez por vuelta. Adivinar antes vale más, y a quien dibuja le conviene que le entiendan. Sin DOM.
 */
export const MAX = 8, DIBUJA_MS = 80_000, ELIGE_MS = 15_000, MUESTRA_MS = 6_000;
export type Fase = "elige" | "dibuja" | "muestra" | "fin";
export interface Partida {
    fase: Fase; queda: number;
    /** Los puestos de quienes juegan, en orden, y los puntos de cada uno. */
    gente: number[]; puntos: number[];
    /** Quiénes faltan por dibujar en esta vuelta; el primero es quien dibuja ahora. */
    faltan: number[]; vuelta: number; vueltas: number;
    /** El número de este turno, desde 1. */
    turno: number;
    opciones: string[]; palabra: string;
    /** Quiénes ya la adivinaron, en orden, y lo que ganó cada uno en este turno. */
    acertaron: number[]; gano: number[];
    /** Las letras que ya se muestran, por posición. */
    vistas: number[]; usadas: string[];
}
type Azar = () => number;
export const quienDibuja = (p: Partida) => p.faltan[0]!;
export const vueltasPara = (personas: number) => (personas <= 3 ? 3 : personas <= 5 ? 2 : 1);

function sortear(lista: readonly string[], usadas: readonly string[], azar: Azar): string[] {
    const libres = lista.filter((w) => !usadas.includes(w)), de = libres.length >= 3 ? [...libres] : [...lista], r: string[] = [];
    while (r.length < 3) r.push(de.splice(Math.floor(azar() * de.length), 1)[0]!);
    return r;
}
const turnoNuevo = (p: Partida, lista: readonly string[], azar: Azar): Partida => { const opciones = sortear(lista, p.usadas, azar); return { ...p, fase: "elige", queda: ELIGE_MS, turno: p.turno + 1, opciones, palabra: "", acertaron: [], gano: p.gente.map(() => 0), vistas: [], usadas: [...p.usadas, ...opciones] }; };
export const empezar = (gente: readonly number[], lista: readonly string[], azar: Azar): Partida => turnoNuevo({ fase: "elige", queda: 0, gente: [...gente], puntos: gente.map(() => 0), faltan: [...gente], vuelta: 1, vueltas: vueltasPara(gente.length), turno: 0, opciones: [], palabra: "", acertaron: [], gano: [], vistas: [], usadas: [] }, lista, azar);
export const elegir = (p: Partida, cual: number): Partida => (p.fase === "elige" && p.opciones[cual] ? { ...p, fase: "dibuja", queda: DIBUJA_MS, palabra: p.opciones[cual]! } : p);
const cerrar = (p: Partida): Partida => ({ ...p, fase: "muestra", queda: MUESTRA_MS });

/** Las letras y espacios de lo que alguien escribió: lo demás no viaja. */
export const limpiar = (t: string) => t.normalize("NFC").replace(/[^\p{L} ]/gu, "").replace(/\s+/g, " ").trim().slice(0, 24);
export type Resultado = "si" | "casi" | "no";
/** ¿Se diferencian en una sola letra: una cambiada, una de más o dos vecinas al revés? */
function porUna(a: string, b: string): boolean {
    if (a === b || Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; let k = 0; while (k < a.length - i && k < b.length - i && a.at(-1 - k) === b.at(-1 - k)) k++;
    const x = a.slice(i, a.length - k), y = b.slice(i, b.length - k); return (x.length <= 1 && y.length <= 1) || (x.length === 2 && x[0] === y[1] && x[1] === y[0]);
}
export function comparar(texto: string, palabra: string): Resultado { const a = plana(limpiar(texto)), b = plana(palabra); return a === b || a.replace(/ /g, "") === b.replace(/ /g, "") ? "si" : b.length > 3 && porUna(a, b) ? "casi" : "no"; }
/** Alguien prueba una palabra. Si acierta suma según el tiempo que queda; cuando ya la tienen todos, se cierra el turno. */
export function probar(p: Partida, puesto: number, texto: string): { p: Partida; r: Resultado } {
    const i = p.gente.indexOf(puesto); if (p.fase !== "dibuja" || i < 0 || puesto === quienDibuja(p) || p.acertaron.includes(puesto)) return { p, r: "no" };
    const r = comparar(texto, p.palabra); if (r !== "si") return { p, r };
    const d = p.gente.indexOf(quienDibuja(p)), suma = Math.round(50 + 50 * (p.queda / DIBUJA_MS)), suyo = Math.round(90 / (p.gente.length - 1)), mas = (l: number[]) => l.map((v, k) => v + (k === i ? suma : k === d ? suyo : 0)), acertaron = [...p.acertaron, puesto], q = { ...p, acertaron, puntos: mas(p.puntos), gano: mas(p.gano) };
    return { p: acertaron.length === p.gente.length - 1 ? cerrar(q) : q, r };
}
const letras = (w: string) => [...w].flatMap((l, i) => (l === " " ? [] : [i]));
/** A la mitad y a los tres cuartos del tiempo se muestra una letra, y nunca más de un tercio de la palabra. */
export const cuantasVistas = (w: string, queda: number) => Math.min(Math.floor(letras(w).length / 3), queda <= DIBUJA_MS * 0.25 ? 2 : queda <= DIBUJA_MS * 0.5 ? 1 : 0);
export function pasar(p: Partida, dt: number, lista: readonly string[], azar: Azar): Partida {
    if (p.fase === "fin") return p; const queda = Math.max(0, p.queda - dt);
    if (queda > 0) {
        if (p.fase !== "dibuja" || cuantasVistas(p.palabra, queda) <= p.vistas.length) return { ...p, queda };
        const libres = letras(p.palabra).filter((i) => !p.vistas.includes(i)); return { ...p, queda, vistas: [...p.vistas, libres[Math.floor(azar() * libres.length)]!] };
    }
    if (p.fase === "elige") return elegir(p, 0); if (p.fase === "dibuja") return cerrar({ ...p, queda });
    return siguiente(p, lista, azar);
}
export function siguiente(p: Partida, lista: readonly string[], azar: Azar): Partida {
    const faltan = p.faltan.slice(1); if (faltan.length) return turnoNuevo({ ...p, faltan }, lista, azar);
    return p.vuelta >= p.vueltas ? { ...p, fase: "fin", queda: 0, faltan: [] } : turnoNuevo({ ...p, vuelta: p.vuelta + 1, faltan: [...p.gente] }, lista, azar);
}
/** Llegó o se fue alguien. Quien llega dibuja al final de la vuelta; si se va quien dibujaba, el turno termina. */
export function ajustar(p: Partida, estan: readonly number[]): Partida {
    if (p.fase === "fin") return p; const nuevos = estan.filter((g) => !p.gente.includes(g)), gente = [...p.gente, ...nuevos], cero = nuevos.map(() => 0), q: Partida = { ...p, gente, puntos: [...p.puntos, ...cero], gano: [...p.gano, ...cero], faltan: [...p.faltan, ...nuevos] };
    const d = quienDibuja(q), quedan = q.faltan.filter((g, i) => i === 0 || estan.includes(g)), r = { ...q, faltan: quedan };
    return !estan.includes(d) && (r.fase === "elige" || r.fase === "dibuja") ? cerrar(r) : r;
}
/** Lo que ven los que adivinan: un hueco por letra. */
export const huecos = (w: string, vistas: readonly number[]) => [...w].map((l, i) => (l === " " ? " " : vistas.includes(i) ? l : "_")).join("");
export const ganadores = (p: Pick<Partida, "gente" | "puntos">) => { const m = Math.max(...p.puntos); return m > 0 ? p.gente.filter((_, i) => p.puntos[i] === m) : []; };
