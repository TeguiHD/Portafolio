import { azarCon, barajar, semillaDe } from "../comun/azar";
import { turnoDelDia } from "../comun/racha";

/**
 * Antes o después, sin DOM: una carta puesta y ocho por ubicar en una línea de tiempo. Lo que se guarda y lo que viaja en un
 * reto es el mazo (por fecha o por código) y los lugares elegidos: de ahí sale todo lo demás.
 */
export interface Carta { i: string; /** El hecho, sin pistas del año. */ t: string; /** Negativo: antes de Cristo. */ a: number; /** De 1, la sabe casi cualquiera, a 3. */ d: 1 | 2 | 3; /** El artículo de Wikipedia en español. */ w: string }
export const POR_UBICAR = 8, POR_MAZO = POR_UBICAR + 1;

/** Parte con la del medio, para que haya espacio a los dos lados, y sigue de la más conocida a la más difícil. */
function ordenar(nueve: Carta[]): Carta[] {
    const porAno = [...nueve].sort((x, y) => x.a - y.a), centro = porAno[Math.floor(porAno.length / 2)]!;
    return [centro, ...nueve.filter((c) => c !== centro).sort((x, y) => x.d - y.d)];
}
/** Saca nueve de años distintos, en el orden en que vienen. Si ya no alcanzan, se repite un año: valen los dos lugares. */
function sacar(pila: Carta[]): Carta[] {
    const anos = new Set<number>(), van: Carta[] = [];
    for (const c of pila) if (van.length < POR_MAZO && !anos.has(c.a)) { anos.add(c.a); van.push(c); }
    for (const c of pila) if (van.length < POR_MAZO && !van.includes(c)) van.push(c);
    return van;
}
/** El mazo de una fecha: no se repite ningún hecho hasta que salen todos. */
export function delDia(todas: readonly Carta[], fecha: string): Carta[] {
    const dias = Math.floor(todas.length / POR_MAZO), dia = turnoDelDia(fecha, dias), pila = barajar([...todas], azarCon(semillaDe("antes o después")));
    for (let i = 0; ; i++) { const van = sacar(pila); if (i === dia) return ordenar(van); for (const c of van) pila.splice(pila.indexOf(c), 1); }
}
/** El mazo de un código, el mismo para quien reta y para quien recibe. */
export const deCodigo = (todas: readonly Carta[], codigo: string): Carta[] => ordenar(sacar(barajar([...todas], azarCon(semillaDe(codigo)))));

/** ¿Va ahí? `lugar` es cuántas cartas de la línea quedan antes. */
export const calza = (linea: readonly Carta[], c: Carta, lugar: number): boolean => (lugar === 0 || linea[lugar - 1]!.a <= c.a) && (lugar === linea.length || c.a <= linea[lugar]!.a);
/** El lugar correcto más cercano al que se eligió. */
export function destino(linea: readonly Carta[], c: Carta, lugar: number): number {
    for (let d = 0; d <= linea.length; d++) for (const l of [lugar - d, lugar + d]) if (l >= 0 && l <= linea.length && calza(linea, c, l)) return l;
    return linea.length;
}
export interface Mesa { linea: Carta[]; /** La que toca, o null si no quedan. */ toca: Carta | null; /** Cómo salió cada una, en orden de juego. */ salio: boolean[]; /** La última puesta: dónde la pusiste y dónde iba. */ ultima: { c: Carta; elegido: number; lugar: number } | null }
export function armar(mazo: readonly Carta[], lugares: readonly number[]): Mesa {
    const linea = mazo.slice(0, 1), salio: boolean[] = []; let ultima: Mesa["ultima"] = null;
    lugares.forEach((elegido, n) => { const c = mazo[n + 1]!, lugar = destino(linea, c, elegido); salio.push(lugar === elegido); linea.splice(lugar, 0, c); ultima = { c, elegido, lugar }; });
    return { linea, toca: mazo[lugares.length + 1] ?? null, salio, ultima };
}
/** ¿Son lugares posibles? La primera se pone entre 0 y 1, la segunda entre 0 y 2… */
export const valen = (x: unknown): x is number[] => Array.isArray(x) && x.length <= POR_UBICAR && x.every((l, i) => Number.isInteger(l) && l >= 0 && l <= i + 1);

export const ano = (a: number) => (a < 0 ? `${-a} a. C.` : String(a));
export const aciertos = (salio: readonly boolean[]) => salio.filter(Boolean).length;
/** Lo que se lee en voz alta y en pantalla después de poner una carta. */
export function dicho({ linea, ultima }: Mesa): string {
    if (!ultima) return "";
    const { c, elegido, lugar } = ultima, antes = linea[lugar - 1], despues = linea[lugar + 1];
    if (elegido === lugar) return `Bien: fue en ${ano(c.a)}.`;
    return `Fue en ${ano(c.a)}: ${elegido < lugar ? `después de «${antes!.t}»` : `antes de «${despues!.t}»`}.`;
}

export const RUTA = "https://devnico.cl/juegos/antes-o-despues";
const cuadros = (salio: readonly boolean[]) => salio.map((b) => (b ? "🟩" : "🟥")).join("");
export function compartirDia(fecha: string, salio: readonly boolean[]): string {
    const [a, m, d] = fecha.split("-");
    return [`Antes o después del ${d}-${m}-${a}: ${aciertos(salio)} de ${POR_UBICAR}`, cuadros(salio), RUTA].join("\n");
}
export interface Reto { codigo: string; marca: number }
export const enlaceReto = ({ codigo, marca }: Reto) => `${RUTA}?mazo=${codigo}&marca=${marca}`;
export const textoReto = (r: Reto) => `Ordené ${r.marca} de ${POR_UBICAR} hechos en la línea de tiempo. ¿Me ganas con los mismos?`;
export const leerMarca = (t: string | null | undefined): number | null => (t && /^\d$/.test(t) && +t <= POR_UBICAR ? +t : null);
/** Cómo quedó un reto, visto por quien lo recibió. */
export const veredicto = (mia: number, suya: number) => (mia > suya ? `Ganaste: ${mia} contra ${suya}` : mia < suya ? `Te ganaron: ${suya} contra ${mia}` : `Empate a ${mia}`);

/** La cuenta de la del día. */
export interface Cuentas { jugadas: number; racha: number; mejor: number; perfectas: number; ultima: string | null }
export const VACIAS: Cuentas = { jugadas: 0, racha: 0, mejor: 0, perfectas: 0, ultima: null };
const conteo = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
export const esCuentas = (x: unknown): x is Cuentas => { const c = x as Cuentas | null; return !!c && [c.jugadas, c.racha, c.mejor, c.perfectas].every(conteo) && (c.ultima === null || typeof c.ultima === "string"); };
/** Suma la del día una sola vez. La racha cuenta días seguidos jugados. */
export function anotar(c: Cuentas, fecha: string, bien: number): Cuentas {
    if (c.ultima === fecha) return c;
    const ayer = new Date(Date.parse(`${fecha}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10), racha = (c.ultima === ayer ? c.racha : 0) + 1;
    return { jugadas: c.jugadas + 1, racha, mejor: Math.max(c.mejor, racha), perfectas: c.perfectas + +(bien === POR_UBICAR), ultima: fecha };
}
