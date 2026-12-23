/**
 * Las reglas del dudo (o cacho), sin pantalla ni red. Cinco dados por persona; se canta cuántos hay de una pinta entre todos
 * los cachos y el siguiente sube, duda o calza. Los ases son comodines. Reglas: es.wikipedia.org/wiki/Dudo_(juego).
 */
export type Pinta = 1 | 2 | 3 | 4 | 5 | 6;
export interface Canto { cantidad: number; pinta: Pinta }
export interface Dicho extends Canto { de: number }
export const PINTAS: readonly Pinta[] = [1, 2, 3, 4, 5, 6], DADOS = 5, MAX_PUESTOS = 6;

export interface Mesa {
    /** Los dados que le quedan a cada puesto; 0 es que ya salió. */
    dados: number[];
    turno: number;
    /** Lo cantado en esta ronda, en orden. */
    dichos: Dicho[];
    /** Ronda de obligar: los ases no son comodines y la pinta queda fija. */
    obliga: boolean;
    /** Quiénes ya tuvieron su ronda de obligar. */
    obligo: boolean[];
    ronda: number;
    gana: number | null;
}
export const nueva = (puestos: number, parte = 0): Mesa => ({ dados: Array<number>(puestos).fill(DADOS), turno: parte, dichos: [], obliga: false, obligo: Array<boolean>(puestos).fill(false), ronda: 1, gana: null });
export const enJuego = (m: Mesa): number => m.dados.reduce((a, b) => a + b, 0);
export const vivos = (m: Mesa): number => m.dados.filter((d) => d > 0).length;
export const ultimo = (m: Mesa): Dicho | null => m.dichos[m.dichos.length - 1] ?? null;
/** El puesto que sigue, hacia la izquierda, entre los que tienen dados. */
export function sigue(m: Pick<Mesa, "dados">, desde: number): number {
    for (let i = 1; i <= m.dados.length; i++) { const p = (desde + i) % m.dados.length; if (m.dados[p]! > 0) return p; }
    return desde;
}

/** Lo menos que puede cantar quien tiene el turno con esa pinta, o null si no puede. */
export function minimo(m: Mesa, pinta: Pinta): number | null {
    const c = ultimo(m), solo = m.dados[m.turno] === 1, tope = enJuego(m); let n: number;
    if (!c) { if (pinta === 1 && !m.obliga && !solo) return null; n = 1; }
    else if (m.obliga) { if (pinta !== c.pinta && !solo) return null; n = c.cantidad + 1; }
    else if (c.pinta === 1) n = pinta === 1 ? c.cantidad + 1 : c.cantidad * 2 + 1;
    else if (pinta === 1) n = Math.floor(c.cantidad / 2) + 1;
    else n = pinta > c.pinta ? c.cantidad : c.cantidad + 1;
    return n <= tope ? n : null;
}
export const sePuede = (m: Mesa, c: Canto): boolean => { const n = m.gana === null ? minimo(m, c.pinta) : null; return n !== null && Number.isInteger(c.cantidad) && c.cantidad >= n && c.cantidad <= enJuego(m); };
export const seDuda = (m: Mesa): boolean => m.gana === null && m.dichos.length > 0;
/** Calzar es decir «justo esos». Vale con la mitad o más de los dados todavía en juego, o si a quien calza le queda uno. */
export const seCalza = (m: Mesa): boolean => seDuda(m) && (enJuego(m) * 2 >= m.dados.length * DADOS || m.dados[m.turno] === 1);
export const cantar = (m: Mesa, c: Canto): Mesa => ({ ...m, dichos: [...m.dichos, { ...c, de: m.turno }], turno: sigue(m, m.turno) });

/** Si ese dado suma para la pinta. */
export const suma = (dado: number, pinta: Pinta, obliga: boolean): boolean => dado === pinta || (dado === 1 && !obliga);
export const cuantos = (manos: readonly (readonly number[])[], pinta: Pinta, obliga: boolean): number => manos.reduce((a, m) => a + m.filter((d) => suma(d, pinta, obliga)).length, 0);

export type Respuesta = "duda" | "calza";
export interface Cierre { que: Respuesta; quien: number; dicho: Dicho; /** Cuántos había de verdad. */ hay: number; pierde: number | null; recupera: number | null }
/** Se levantan los cachos: se cuenta y se ajustan los dados. La ronda siguiente la parte quien perdió o recuperó uno. */
export function cerrar(m: Mesa, manos: readonly (readonly number[])[], que: Respuesta): { mesa: Mesa; cierre: Cierre } {
    const dicho = ultimo(m)!, quien = m.turno, hay = cuantos(manos, dicho.pinta, m.obliga), justo = hay === dicho.cantidad;
    const pierde = que === "duda" ? (hay >= dicho.cantidad ? quien : dicho.de) : justo ? null : quien, recupera = que === "calza" && justo ? quien : null;
    const dados = m.dados.map((d, p) => (p === pierde ? d - 1 : p === recupera ? Math.min(DADOS, d + 1) : d));
    return { mesa: abrir({ ...m, dados }, (pierde ?? recupera)!, pierde), cierre: { que, quien, dicho, hay, pierde, recupera } };
}
/** La ronda que viene, desde los dados que quedaron. */
function abrir(m: Mesa, parte: number, pierde: number | null): Mesa {
    const quedan = m.dados.flatMap((d, p) => (d > 0 ? [p] : [])), turno = m.dados[parte]! > 0 ? parte : sigue(m, parte);
    // Obligar es una sola vez por persona, al quedar con un dado; de a dos ya no se juega.
    const obliga = pierde !== null && m.dados[pierde] === 1 && !m.obligo[pierde] && quedan.length > 2;
    return { ...m, turno, dichos: [], obliga, obligo: m.obligo.map((o, p) => o || (obliga && p === pierde)), ronda: m.ronda + 1, gana: quedan.length === 1 ? quedan[0]! : null };
}
/** Alguien se fue de la sala: salen sus dados y la ronda se juega de nuevo. */
export const retirar = (m: Mesa, quien: number): Mesa => abrir({ ...m, dados: m.dados.map((d, p) => (p === quien ? 0 : d)) }, m.turno, null);

export const tirar = (n: number, azar: () => number): number[] => Array.from({ length: n }, () => 1 + Math.floor(azar() * 6));

const UNO: Record<Pinta, string> = { 1: "as", 2: "tonto", 3: "tren", 4: "cuadra", 5: "quina", 6: "sexta" }, VARIOS: Record<Pinta, string> = { 1: "ases", 2: "tontos", 3: "trenes", 4: "cuadras", 5: "quinas", 6: "sextas" };
const NUMEROS = ["cero", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince"];
export const nombrePinta = (p: Pinta, n = 2): string => (n === 1 ? UNO : VARIOS)[p];
/** «cuatro quinas», «una sexta». */
export const enPalabras = (c: Canto): string => `${c.cantidad === 1 && c.pinta > 3 ? "una" : NUMEROS[c.cantidad] ?? c.cantidad} ${nombrePinta(c.pinta, c.cantidad)}`;
