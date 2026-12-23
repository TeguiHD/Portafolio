import { DADOS, MAX_PUESTOS, type Dicho, type Mesa, type Pinta, type Respuesta } from "./motor";

/**
 * El dudo por enlace, sin que nadie vea ni cambie los dados de otro (tampoco quien creó la sala). Al empezar la ronda cada
 * equipo inventa un secreto y manda solo su sello (un resumen SHA-256); cuando están todos los sellos, cada uno suelta un azar
 * a la vista. Los dados de una persona salen de su secreto con el azar de los demás: no los puede elegir, porque ya selló, y los
 * demás no los pueden saber, porque no conocen el secreto. Al levantar los cachos se muestran los secretos y todos comprueban.
 *
 * Los mensajes pueden perderse o llegar desordenados: cada uno vale por sí solo y se repite hasta que aparece en la mesa.
 */
export type Etapa = "sella" | "azar" | "canta" | "muestra" | "fin";
export const ETAPAS: readonly Etapa[] = ["sella", "azar", "canta", "muestra", "fin"];
export interface Publica {
    partida: number; etapa: Etapa; mesa: Mesa;
    /** El puesto en la sala de cada jugador: si alguien se fue antes de empezar, los números no calzan. */
    asientos: number[];
    sellos: string[]; azares: string[]; secretos: string[];
    /** Cómo terminó de cantarse la ronda. */
    respuesta: { que: Respuesta; quien: number } | null;
}
export const vacios = (n: number): string[] => Array<string>(n).fill("");
export const publica = (partida: number, mesa: Mesa, asientos: number[]): Publica => { const n = mesa.dados.length; return { partida, etapa: mesa.gana === null ? "sella" : "fin", mesa, asientos, sellos: vacios(n), azares: vacios(n), secretos: vacios(n), respuesta: null }; };

const HEX = /^[0-9a-f]{32}$/, hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export const inventar = (): string => hex(crypto.getRandomValues(new Uint8Array(16)));
const resumir = async (t: string): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
/** El sello lleva la partida, la ronda y el puesto: no sirve copiar el de otro ni reusar uno viejo. */
export const sellar = async (secreto: string, partida: number, ronda: number, puesto: number): Promise<string> => hex(await resumir(`sello|${partida}|${ronda}|${puesto}|${secreto}`)).slice(0, 32);
/** Los dados de un puesto, desde su secreto y el azar de los demás. */
export async function dadosDe(p: Pick<Publica, "partida" | "azares" | "mesa">, puesto: number, secreto: string): Promise<number[]> {
    const ajeno = p.azares.map((a, i) => (i === puesto ? "-" : a)).join("|"), sale: number[] = [], n = p.mesa.dados[puesto]!;
    // Un byte de 252 o más se bota: si no, los números bajos saldrían un poco más seguido.
    for (let v = 0; sale.length < n; v++) for (const b of await resumir(`dados|${p.partida}|${p.mesa.ronda}|${puesto}|${v}|${secreto}|${ajeno}`)) if (b < 252 && sale.length < n) sale.push(1 + (b % 6));
    return sale;
}
export const enMesa = (m: Mesa): number[] => m.dados.flatMap((d, p) => (d > 0 ? [p] : []));
export const todos = (m: Mesa, x: readonly string[]): boolean => enMesa(m).every((p) => x[p]);

// ——— Lo que mandan los invitados ———
export type Pedido = { que: "sello" | "azar" | "secreto"; partida: number; ronda: number; valor: string } | { que: "canta"; partida: number; ronda: number; n: number; cantidad: number; pinta: Pinta } | { que: Respuesta; partida: number; ronda: number; n: number };
const LETRA = { sello: "C", azar: "P", secreto: "S", canta: "J", duda: "D", calza: "K" } as const, DE_LETRA = Object.fromEntries(Object.entries(LETRA).map(([k, v]) => [v, k])) as Record<string, Pedido["que"]>;
const entero = (x: unknown, a: number, b: number): x is number => typeof x === "number" && Number.isInteger(x) && x >= a && x <= b;
const RONDAS = 1e4, PARTIDAS = 1e9;
export const empacarPedido = (p: Pedido): string => `${LETRA[p.que]}${JSON.stringify("valor" in p ? [p.partida, p.ronda, p.valor] : p.que === "canta" ? [p.partida, p.ronda, p.n, p.cantidad, p.pinta] : [p.partida, p.ronda, p.n])}`;
export function desempacarPedido(t: string): Pedido | null {
    const que = Object.hasOwn(DE_LETRA, t[0] ?? "") ? DE_LETRA[t[0]!]! : null; if (!que || t.length > 120) return null;
    let a: unknown; try { a = JSON.parse(t.slice(1)); } catch { return null; }
    if (!Array.isArray(a) || !entero(a[0], 1, PARTIDAS) || !entero(a[1], 1, RONDAS)) return null;
    const [partida, ronda, x, cantidad, pinta] = a as [number, number, unknown, unknown, unknown];
    if (que === "sello" || que === "azar" || que === "secreto") return a.length === 3 && typeof x === "string" && HEX.test(x) ? { que, partida, ronda, valor: x } : null;
    if (!entero(x, 0, 200)) return null;
    if (que !== "canta") return a.length === 3 ? { que, partida, ronda, n: x } : null;
    return a.length === 5 && entero(cantidad, 1, MAX_PUESTOS * DADOS) && entero(pinta, 1, 6) ? { que, partida, ronda, n: x, cantidad, pinta: pinta as Pinta } : null;
}

// ——— La mesa, que manda quien creó la sala ———
export function empacar(p: Publica): string {
    const m = p.mesa, r = p.respuesta;
    return `E${JSON.stringify([p.partida, ETAPAS.indexOf(p.etapa), m.ronda, m.turno, m.obliga ? 1 : 0, m.gana ?? -1, m.dados, m.obligo.map(Number), m.dichos.flatMap((d) => [d.de, d.cantidad, d.pinta]), p.sellos, p.azares, p.secretos, r ? [r.que === "duda" ? 0 : 1, r.quien] : 0, p.asientos])}`;
}
export function desempacar(t: string): Publica | null {
    if (t[0] !== "E" || t.length > 4000) return null;
    let a: unknown; try { a = JSON.parse(t.slice(1)); } catch { return null; }
    if (!Array.isArray(a) || a.length !== 14) return null;
    const [partida, etapa, ronda, turno, obliga, gana, dados, obligo, dichos, sellos, azares, secretos, r, asientos] = a as unknown[];
    if (!Array.isArray(dados) || dados.length < 2 || dados.length > MAX_PUESTOS || !dados.every((d) => entero(d, 0, DADOS))) return null;
    const n = dados.length, textos = (x: unknown): x is string[] => Array.isArray(x) && x.length === n && x.every((s) => s === "" || (typeof s === "string" && HEX.test(s)));
    if (!entero(partida, 1, PARTIDAS) || !entero(etapa, 0, ETAPAS.length - 1) || !entero(ronda, 1, RONDAS) || !entero(turno, 0, n - 1) || !entero(obliga, 0, 1) || !entero(gana, -1, n - 1)) return null;
    if (!Array.isArray(obligo) || obligo.length !== n || !obligo.every((o) => entero(o, 0, 1)) || !textos(sellos) || !textos(azares) || !textos(secretos)) return null;
    if (!Array.isArray(asientos) || asientos.length !== n || !asientos.every((q) => entero(q, 0, 7)) || new Set(asientos).size !== n) return null;
    if (!Array.isArray(dichos) || dichos.length % 3 || dichos.length > 600) return null;
    const lista: Dicho[] = [];
    for (let i = 0; i < dichos.length; i += 3) { const [de, cantidad, pinta] = dichos.slice(i, i + 3) as unknown[]; if (!entero(de, 0, n - 1) || !entero(cantidad, 1, n * DADOS) || !entero(pinta, 1, 6)) return null; lista.push({ de, cantidad, pinta: pinta as Pinta }); }
    let respuesta: Publica["respuesta"] = null;
    if (r !== 0) { if (!Array.isArray(r) || r.length !== 2 || !entero(r[0], 0, 1) || !entero(r[1], 0, n - 1) || !lista.length) return null; respuesta = { que: r[0] ? "calza" : "duda", quien: r[1] }; }
    if (ETAPAS[etapa] === "muestra" && !respuesta) return null;
    return { partida, etapa: ETAPAS[etapa]!, mesa: { dados: dados as number[], turno, dichos: lista, obliga: !!obliga, obligo: (obligo as number[]).map(Boolean), ronda, gana: gana < 0 ? null : gana }, asientos: asientos as number[], sellos, azares, secretos, respuesta };
}
/** Lo más nuevo gana: partida, ronda, etapa y cuántos han cantado. */
export const avance = (p: Publica): number[] => [p.partida, p.mesa.ronda, ETAPAS.indexOf(p.etapa), p.mesa.dichos.length];
export const esAnterior = (a: Publica, b: Publica): boolean => { const x = avance(a), y = avance(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i]! < y[i]!; return false; };

/** Las manos de todos a partir de los secretos mostrados; `falsos` son los puestos cuyo secreto no calza con su sello. */
export async function comprobar(p: Publica): Promise<{ manos: number[][]; falsos: number[] }> {
    const falsos: number[] = [], manos = await Promise.all(p.mesa.dados.map(async (d, i) => { if (!d) return []; if ((await sellar(p.secretos[i]!, p.partida, p.mesa.ronda, i)) !== p.sellos[i]) falsos.push(i); return dadosDe(p, i, p.secretos[i]!); }));
    return { manos, falsos: falsos.sort() };
}
