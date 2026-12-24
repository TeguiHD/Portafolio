import { CARTAS, LARGO, MAX, RONDAS, type Clase, type Juego, type Jugada, type Mesa, type Paso } from "./motor";

/**
 * La carioca por enlace. Quien crea la sala reparte y lleva la mesa; a los demás les llega lo que se ve y, aparte, su propia mano
 * cifrada con una clave que solo tienen los dos (ECDH). Así nadie ve las cartas de otro aunque los mensajes pasen por todos. Quien
 * reparte sí tiene las cartas en su equipo, como quien baraja en una mesa de verdad.
 *
 * Los mensajes pueden perderse o llegar desordenados: cada uno vale por sí solo, lleva el número de la jugada y se repite.
 */
export interface Publica {
    n: number; partida: number; ronda: number; hasta: number; paso: Paso; turno: number; parte: number; cuantas: number[]; mazo: number;
    /** Las dos de arriba, y cuántas hay en total. */
    pozo: number[]; enPozo: number; juegos: Juego[]; bajo: number[]; vuelta: number; robada: number; delPozo: boolean; cuentas: number[][]; gano: number; turnos: number;
    /** El puesto en la sala de cada quien, y a quiénes los está supliendo el bot. */
    asientos: number[]; suple: number[];
    /** Las manos al cerrar la ronda. */
    abiertas: number[][] | null; llave: string; manos: string[];
}
const CLASES: Clase[] = ["trio", "escala", "sucia"], PASOS: Paso[] = ["roba", "bota", "ronda", "fin"];
export function publicar(m: Mesa, extra: Pick<Publica, "n" | "partida" | "asientos" | "suple" | "llave" | "manos">): Publica {
    const cerrada = m.paso === "ronda" || m.paso === "fin";
    return { ...extra, ronda: m.ronda, hasta: m.hasta, paso: m.paso, turno: m.turno, parte: m.parte, cuantas: m.manos.map((x) => x.length), mazo: m.mazo.length, pozo: m.pozo.slice(-2), enPozo: m.pozo.length, juegos: m.juegos, bajo: m.bajo, vuelta: m.vuelta, robada: m.delPozo ? m.robada : -1, delPozo: m.delPozo, cuentas: m.cuentas, gano: m.gano, turnos: m.turnos, abiertas: cerrada ? m.manos : null };
}
/** La mesa como la ve un invitado: las cartas ajenas son −1. */
export function mesaDe(p: Publica, yo: number, mano: number[]): Mesa {
    const tapadas = (n: number) => Array<number>(n).fill(-1);
    return { ronda: p.ronda, hasta: p.hasta, paso: p.paso, turno: p.turno, parte: p.parte, manos: p.abiertas ?? p.cuantas.map((n, i) => (i === yo ? mano : tapadas(n))), mazo: tapadas(p.mazo), pozo: [...tapadas(Math.max(0, p.enPozo - p.pozo.length)), ...p.pozo], juegos: p.juegos, bajo: p.bajo, vuelta: p.vuelta, robada: p.robada, delPozo: p.delPozo, cuentas: p.cuentas, gano: p.gano, turnos: p.turnos };
}
export const empacar = (p: Publica): string => `E${JSON.stringify([p.n, p.partida, p.ronda, p.hasta, PASOS.indexOf(p.paso), p.turno, p.parte, p.cuantas, p.mazo, p.pozo, p.enPozo, p.juegos.map((j) => [CLASES.indexOf(j.clase), j.de, j.cartas]), p.bajo, p.vuelta, p.robada, p.delPozo ? 1 : 0, p.cuentas, p.gano, p.turnos, p.asientos, p.suple, p.abiertas ?? 0, p.llave, p.manos])}`;

const entero = (x: unknown, a: number, b: number): x is number => typeof x === "number" && Number.isInteger(x) && x >= a && x <= b;
const lista = (x: unknown, n: number, a: number, b: number): x is number[] => Array.isArray(x) && x.length <= n && x.every((v) => entero(v, a, b));
const carta = (x: unknown): x is number => entero(x, 0, CARTAS - 1);
const B64 = /^[A-Za-z0-9+/=]{0,200}$/;
export function desempacar(t: string): Publica | null {
    if (t[0] !== "E" || t.length > 4096) return null; let a: unknown; try { a = JSON.parse(t.slice(1)); } catch { return null; } if (!Array.isArray(a) || a.length !== 24) return null;
    const [n, partida, ronda, hasta, paso, turno, parte, cuantas, mazo, pozo, enPozo, juegos, bajo, vuelta, robada, delPozo, cuentas, gano, turnos, asientos, suple, abiertas, llave, manos] = a as unknown[];
    if (!lista(cuantas, MAX, 0, 60) || cuantas.length < 2) return null; const p = cuantas.length, puesto = p - 1;
    if (!entero(n, 0, 1e9) || !entero(partida, 1, 1e9) || !entero(ronda, 0, RONDAS.length - 1) || !entero(hasta, 1, RONDAS.length) || !entero(paso, 0, 3) || !entero(turno, 0, puesto) || !entero(parte, 0, puesto) || !entero(mazo, 0, CARTAS) || !lista(pozo, 2, 0, CARTAS - 1) || !entero(enPozo, pozo.length, CARTAS)) return null;
    if (!lista(bajo, p, -1, 1e4) || bajo.length !== p || !entero(vuelta, 0, 1e4) || !entero(robada, -1, CARTAS - 1) || !entero(gano, -1, puesto) || !entero(turnos, 0, 1e4) || !lista(asientos, p, 0, 7) || asientos.length !== p || !lista(suple, p, 0, puesto)) return null;
    if (!Array.isArray(cuentas) || cuentas.length !== p || !cuentas.every((x) => lista(x, RONDAS.length, 0, 2000))) return null;
    if (!Array.isArray(juegos) || juegos.length > 20 || !juegos.every((j) => Array.isArray(j) && entero(j[0], 0, 2) && entero(j[1], 0, puesto) && lista(j[2], 13, 0, CARTAS - 1) && (j[2] as number[]).length >= LARGO[CLASES[j[0] as number]!])) return null;
    if (abiertas !== 0 && !(Array.isArray(abiertas) && abiertas.length === p && abiertas.every((x) => lista(x, 60, 0, CARTAS - 1)))) return null;
    if (typeof llave !== "string" || !B64.test(llave) || !Array.isArray(manos) || manos.length !== p || !manos.every((x) => typeof x === "string" && B64.test(x))) return null;
    return { n, partida, ronda, hasta, paso: PASOS[paso]!, turno, parte, cuantas, mazo, pozo, enPozo, juegos: (juegos as [number, number, number[]][]).map(([c, de, cartas]) => ({ clase: CLASES[c]!, de, cartas })), bajo, vuelta, robada, delPozo: !!delPozo, cuentas: cuentas as number[][], gano, turnos, asientos, suple, abiertas: abiertas === 0 ? null : (abiertas as number[][]), llave, manos: manos as string[] };
}
/** Lo que manda un invitado: su jugada, con el número de la mesa que estaba mirando. */
export interface Pedido { partida: number; n: number; jugada: Jugada }
export const empacarPedido = (p: Pedido): string => `J${JSON.stringify([p.partida, p.n, p.jugada.que, p.jugada.que === "baja" ? p.jugada.juegos : p.jugada.que === "bota" ? p.jugada.carta : p.jugada.que === "pega" ? [p.jugada.carta, p.jugada.juego] : 0])}`;
export function desempacarPedido(t: string): Pedido | null {
    if (t[0] !== "J" || t.length > 400) return null; let a: unknown; try { a = JSON.parse(t.slice(1)); } catch { return null; }
    if (!Array.isArray(a) || !entero(a[0], 1, 1e9) || !entero(a[1], 0, 1e9)) return null; const [partida, n, que, x] = a as [number, number, unknown, unknown], con = (jugada: Jugada): Pedido => ({ partida, n, jugada });
    if (que === "mazo" || que === "pozo") return con({ que }); if (que === "bota" && carta(x)) return con({ que, carta: x });
    if (que === "pega" && Array.isArray(x) && carta(x[0]) && entero(x[1], 0, 30)) return con({ que, carta: x[0], juego: x[1] });
    return que === "baja" && Array.isArray(x) && x.length <= 4 && x.every((j) => lista(j, 13, 0, CARTAS - 1)) ? con({ que, juegos: x as number[][] }) : null;
}

// ——— Las manos cifradas ———
const aTexto = (b: Uint8Array) => btoa(String.fromCharCode(...b)), aBytes = (t: string) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
const CURVA = { name: "ECDH", namedCurve: "P-256" };
export interface Llaves { privada: CryptoKey; publica: string }
export async function crearLlaves(): Promise<Llaves> { const k = (await crypto.subtle.generateKey(CURVA, false, ["deriveKey"])) as CryptoKeyPair; return { privada: k.privateKey, publica: aTexto(new Uint8Array(await crypto.subtle.exportKey("raw", k.publicKey))) }; }
export async function claveCon(privada: CryptoKey, otra: string): Promise<CryptoKey | null> {
    try { return await crypto.subtle.deriveKey({ name: "ECDH", public: await crypto.subtle.importKey("raw", aBytes(otra), CURVA, false, []) }, privada, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]); } catch { return null; }
}
/** El número de la jugada va sellado con la mano: no se puede reenviar una vieja como si fuera la de ahora. */
const con = (iv: Uint8Array<ArrayBuffer>, n: number) => ({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(`mano|${n}`) });
export async function cerrarMano(k: CryptoKey, mano: readonly number[], n: number): Promise<string> { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt(con(iv, n), k, Uint8Array.from(mano))), t = new Uint8Array(12 + c.length); t.set(iv); t.set(c, 12); return aTexto(t); }
export async function abrirMano(k: CryptoKey, t: string, n: number): Promise<number[] | null> { try { const b = aBytes(t), m = [...new Uint8Array(await crypto.subtle.decrypt(con(b.slice(0, 12), n), k, b.slice(12)))]; return m.every(carta) ? m : null; } catch { return null; } }
