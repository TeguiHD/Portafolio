/**
 * Abre el contenedor «TMP1»: tablas de enteros con su cabecera. Puro: recibe octetos ya descomprimidos y devuelve números.
 * Sin red, sin página y sin dependencias; el mismo archivo sirve en cualquier sitio que corra JavaScript.
 *
 * «Sin dato» es siempre NaN. Nunca cero: el cero medido viene con su propio código.
 */

export interface Tabla {
  nombre: string;
  filas: number;
  columnas: number;
  /** Mes de la primera columna, contado como año × 12 + mes − 1, si las columnas son meses. */
  mes0: number | null;
  /** Año de la primera columna, si las columnas son años. */
  anio0: number | null;
  /** fila × columnas + columna. NaN donde no hay dato. */
  v: Float64Array;
}

export interface Archivo {
  cabecera: Record<string, unknown>;
  nombres: string[];
  /** La tabla ya en sus unidades, o null si el archivo no la trae. Se abre recién cuando se pide. */
  tabla(nombre: string): Tabla | null;
}

interface Ficha { n: string; f: number; c: number; b: number; e: number; p: "i" | "a" | "n" | number; d?: number; r?: number; m0?: string; a0?: number }

const HUECO = -0x80000000;
/** Ningún archivo nuestro pasa de esto. Una cabecera que pida más está mala, y no se le reserva memoria. */
const MAXIMO = 4_000_000;
const falla = (que: string): never => { throw new Error(`Archivo de la línea de tiempo: ${que}`); };
const entero = (x: unknown, min: number, max: number): boolean => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;

export const aMes = (t: string): number => {
  const m = /^(\d{4})-(\d{2})$/.exec(t);
  return m && +m[2] >= 1 && +m[2] <= 12 ? +m[1] * 12 + +m[2] - 1 : falla(`mes «${t}»`);
};
export const deMes = (k: number): string => `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, "0")}`;

function revisa(t: Ficha): void {
  if (typeof t?.n !== "string" || !entero(t.f, 1, MAXIMO) || !entero(t.c, 1, MAXIMO) || t.f * t.c > MAXIMO) falla("tabla con tamaño imposible");
  if (!entero(t.b, 1, 3) || !Number.isFinite(t.e) || t.e <= 0 || !Number.isFinite(t.d ?? 0)) falla(`tabla «${t.n}» mal descrita`);
  if (!(t.p === "i" || t.p === "a" || t.p === "n" || entero(t.p, 1, 1200))) falla(`predictor de «${t.n}»`);
}

/** De códigos a enteros: el código 0 es hueco; los demás, un zigzag que se suma a lo predicho. */
function enteros(o: Uint8Array, p: number, { f, c, b, p: q }: Ficha): Int32Array {
  const k = f * c, n = new Int32Array(k);
  const columna = q === "a", largo = columna ? f : c, vueltas = columna ? c : f, paso = columna ? c : 1;
  for (let i = 0; i < vueltas; i++) {
    let ultimo = 0;
    for (let j = 0, s = columna ? i : i * c; j < largo; j++, s += paso) {
      let z = o[p + s];
      if (b > 1) z |= o[p + k + s] << 8;
      if (b > 2) z |= o[p + 2 * k + s] << 16;
      if (!z) { n[s] = HUECO; continue; }
      z--;
      const base = q === "n" ? 0 : typeof q === "number" && j >= q && n[s - q] !== HUECO ? n[s - q] : ultimo;
      ultimo = n[s] = base + (z & 1 ? -((z + 1) >> 1) : z >> 1);
    }
  }
  return n;
}

export function abre(o: Uint8Array): Archivo {
  if (o.length < 8 || o[0] !== 0x54 || o[1] !== 0x4d || o[2] !== 0x50 || o[3] !== 0x31) falla("no es de los nuestros");
  const h = new DataView(o.buffer, o.byteOffset, o.byteLength).getUint32(4, true);
  if (8 + h > o.length) falla("llegó cortado");
  let cabecera: Record<string, unknown>;
  try { cabecera = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(o.subarray(8, 8 + h))); } catch { return falla("cabecera ilegible"); }
  const fichas = cabecera?.t as Ficha[];
  if (!Array.isArray(fichas)) falla("sin tablas");
  const donde = new Map<string, [Ficha, number]>();
  let p = 8 + h;
  for (const t of fichas) { revisa(t); donde.set(t.n, [t, p]); p += t.f * t.c * t.b; }
  if (p !== o.length) falla(p > o.length ? "llegó cortado" : "sobran octetos");
  const listas = new Map<string, Tabla>();
  return {
    cabecera, nombres: [...donde.keys()],
    tabla(nombre) {
      const ya = listas.get(nombre), d = donde.get(nombre);
      if (ya || !d) return ya ?? null;
      const [t, en] = d, n = enteros(o, en, t), v = new Float64Array(n.length), suma = t.d ?? 0;
      for (let i = 0; i < n.length; i++) { const x = n[i] * t.e; v[i] = n[i] === HUECO ? NaN : (t.r ? x * x : x) + suma; }
      const sale: Tabla = { nombre, filas: t.f, columnas: t.c, mes0: t.m0 === undefined ? null : aMes(t.m0), anio0: t.a0 ?? null, v };
      listas.set(nombre, sale);
      return sale;
    },
  };
}
