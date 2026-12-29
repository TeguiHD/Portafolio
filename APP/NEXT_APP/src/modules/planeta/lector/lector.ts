/**
 * La línea de tiempo del planeta: del archivo abierto a lo que se pregunta. Un punto en una fecha, la serie de un punto, dos épocas
 * frente a frente y el mapa de un año. Puro: no pide nada a la red; quien lo usa le pasa los archivos ya bajados.
 */
import { abre, aMes, deMes, type Archivo } from "./formato";
export { abre, aMes, deMes, type Archivo };

/** Lo que cambia de una serie a otra. Los números de verdad (fuente, licencia, hasta cuándo) están en el índice. */
export const SERIES = {
  temperatura: { paso: 2, suma: false, meses: 10 },
  lluvia: { paso: 1, suma: true, meses: 12 },
  agua: { paso: 2, suma: false, meses: 6 },
  subterranea: { paso: 2, suma: false, meses: 6 },
  fuego: { paso: 1, suma: true, meses: 12 },
} as const;
export type Clave = keyof typeof SERIES;

/** Un valor por mes desde `mes0` (año × 12 + mes − 1). NaN: sin dato. */
export interface Mensual { mes0: number; v: Float64Array }
/** Un valor por año desde `anio0`. NaN: sin dato. */
export interface Anual { anio0: number; v: Float64Array }
export interface Periodo { de: number; a: number }

const RAD = Math.PI / 180;
export function km(la1: number, lo1: number, la2: number, lo2: number): number {
  const s = Math.sin(((la2 - la1) * RAD) / 2) ** 2 + Math.cos(la1 * RAD) * Math.cos(la2 * RAD) * Math.sin(((lo2 - lo1) * RAD) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
}
/** Longitud entre −180 y 180, aunque el mapa haya dado la vuelta. */
export const vuelta = (lon: number): number => ((((lon + 180) % 360) + 360) % 360) - 180;

/** Fila y columna de un punto en una grilla global de `paso` grados: la fila 0 toca el polo norte y la columna 0 parte en 180° O. */
export function celda(paso: number, lat: number, lon: number): [number, number] {
  const f = Math.min(180 / paso - 1, Math.max(0, Math.floor((90 - lat) / paso))), c = Math.floor((vuelta(lon) + 180) / paso);
  return [f, Math.min(360 / paso - 1, c)];
}
/** El archivo que hay que bajar para un punto: `lugar/<nombre>.gz`, `reciente/<nombre>.gz` y, en Chile, `pozos/<nombre>.gz`. */
export const tesela = (lat: number, lon: number): string => celda(4, lat, lon).join("-");
/**
 * Las teselas del lado, de la más cercana a la más lejana, si el punto está a 150 km o menos de su borde. Solo hacen falta en la costa:
 * cuando `mensual` da null para una serie (en Constitución, el agua por satélite), se pide la primera y se pregunta de nuevo con ella.
 */
export function vecinas(lat: number, lon: number): string[] {
  const [f, c] = celda(4, lat, lon), x = vuelta(lon), l: [number, string][] = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    if ((!i && !j) || f + i < 0 || f + i > 44) continue;
    const d = km(lat, x, Math.min(90 - (f + i) * 4, Math.max(86 - (f + i) * 4, lat)), j < 0 ? c * 4 - 180 : j > 0 ? c * 4 - 176 : x);
    if (d <= 150) l.push([d, `${f + i}-${(c + j + 90) % 90}`]);
  }
  return l.sort((a, b) => a[0] - b[0]).map((t) => t[1]);
}

// ------------------------------------------------------------------ serie de un punto

export interface Cuadro { fila: number; lat: number; lon: number; paso: number; /** Km del punto al centro del cuadro usado, si no es el suyo; 0 si es el suyo. */ corrido: number }

/** El cuadro del punto; si es puro mar o no tiene ningún dato, el más cercano con datos dentro del archivo que se le pasa, a 150 km o menos. */
export function cuadroDe(lugar: Archivo, clave: Clave, lat: number, lon: number): Cuadro | null {
  const t = lugar.tabla(clave), { paso } = SERIES[clave], n = 4 / paso;
  if (!t) return null;
  const [f, c] = celda(paso, lat, lon), [tf, tc] = (lugar.cabecera.lugar as [number, number] | undefined) ?? celda(4, lat, lon);
  let mejor: Cuadro | null = null;
  for (let i = 0; i < t.filas; i++) {
    const la = 90 - (tf * n + Math.floor(i / n) + 0.5) * paso, lo = (tc * n + (i % n) + 0.5) * paso - 180;
    const suyo = tf * n + Math.floor(i / n) === f && tc * n + (i % n) === c, d = suyo ? 0 : km(lat, lon, la, lo);
    if (d > 150 || (mejor && d >= mejor.corrido)) continue;
    if (t.v.subarray(i * t.columnas, (i + 1) * t.columnas).some((x) => x === x)) mejor = { fila: i, lat: la, lon: lo, paso, corrido: d };
  }
  return mejor;
}

const fila = (a: Archivo | null, tabla: string, i: number): Mensual | null => {
  const t = a?.tabla(tabla);
  return t && t.mes0 !== null && i < t.filas ? { mes0: t.mes0, v: t.v.subarray(i * t.columnas, (i + 1) * t.columnas) } : null;
};
/** La base y lo reciente, en una sola serie. Si se pisan, manda lo reciente; entre medio puede haber hueco. */
export function une(a: Mensual | null, b: Mensual | null): Mensual | null {
  if (!a || !b) return a ?? b;
  const mes0 = Math.min(a.mes0, b.mes0), v = new Float64Array(Math.max(a.mes0 + a.v.length, b.mes0 + b.v.length) - mes0).fill(NaN);
  v.set(a.v, a.mes0 - mes0);
  b.v.forEach((x, i) => { if (x === x) v[b.mes0 - mes0 + i] = x; });
  return { mes0, v };
}

/** Todos los meses de un punto. null: esa serie no tiene nada ahí. */
export function mensual(clave: Clave, lat: number, lon: number, lugar: Archivo, reciente: Archivo | null = null): (Mensual & { cuadro: Cuadro }) | null {
  const c = cuadroDe(lugar, clave, lat, lon), s = c && une(fila(lugar, clave, c.fila), fila(reciente, clave, c.fila));
  return c && s ? { ...s, cuadro: c } : null;
}

/** El valor de un mes. NaN si no hay dato, y también si la fecha queda fuera de la serie. */
export const valor = (s: Mensual, anio: number, mes: number): number => s.v[anio * 12 + mes - 1 - s.mes0] ?? NaN;

/** De meses a años: suma o promedio, y solo si están los meses que hacen falta. Un año a medias, o el que está en curso, queda sin dato. */
export function porAnio(s: Mensual, suma: boolean, meses: number, solo?: readonly number[]): Anual {
  const anio0 = Math.floor(s.mes0 / 12), fin = s.mes0 + s.v.length, n = Math.ceil(fin / 12) - anio0, v = new Float64Array(n).fill(NaN);
  const cuales = solo ?? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], pide = solo ? solo.length : meses;
  for (let i = 0; i < n; i++) {
    if (!solo && (anio0 + i + 1) * 12 > fin) break;
    let t = 0, k = 0;
    for (const m of cuales) { const x = valor(s, anio0 + i, m); if (x === x) { t += x; k++; } }
    if (k >= pide && k > 0) v[i] = suma ? t : t / k;
  }
  return { anio0, v };
}

/**
 * Los años de una estación de temperatura. A muchos les faltan uno o dos meses, y promediar los que quedan miente: sin enero, un año
 * chileno sale más frío. Cada mes se compara con lo normal de ese mes en la estación, se promedia esa diferencia y se suma lo normal del año.
 */
export function porAnioParejo(s: Mensual, meses: number): Anual {
  const t = new Float64Array(12), k = new Float64Array(12);
  s.v.forEach((x, i) => { if (x === x) { const m = (s.mes0 + i) % 12; t[m] += x; k[m]++; } });
  const normal = t.map((x, m) => x / k[m]), delAnio = normal.reduce((a, x) => a + x, 0) / 12;
  const a = porAnio({ mes0: s.mes0, v: s.v.map((x, i) => x - normal[(s.mes0 + i) % 12]) }, false, meses);
  return { anio0: a.anio0, v: a.v.map((x) => x + delAnio) };
}

/**
 * Los años de un punto. `solo` deja comparar un mes o una estación: [4] es «los abriles». El agua por satélite trae su promedio
 * anual ya hecho, sin el ir y venir de cada año, porque le faltan meses y promediarla a secas la movería.
 */
export function anual(clave: Clave, lat: number, lon: number, lugar: Archivo, reciente: Archivo | null = null, solo?: readonly number[]): (Anual & { cuadro: Cuadro }) | null {
  const { suma, meses } = SERIES[clave];
  if ((clave === "agua" || clave === "subterranea") && !solo) {
    const c = cuadroDe(lugar, clave, lat, lon), t = lugar.tabla(`${clave}-anual`);
    return c && t && t.anio0 !== null ? { anio0: t.anio0, v: t.v.subarray(c.fila * t.columnas, (c.fila + 1) * t.columnas), cuadro: c } : null;
  }
  const s = mensual(clave, lat, lon, lugar, reciente);
  return s && { ...porAnio(s, suma, meses, solo), cuadro: s.cuadro };
}

/** Una zona y una fecha en que una serie no sirve para comparar, con su porqué. Viene en el índice. */
export interface Duda { /** Sur, oeste, norte y este. */ caja: [number, number, number, number]; /** Comparar un lado y otro de este mes engaña. */ desde: string; porque: string }
/** Las dudas que tocan a un punto y, si se pasan dos épocas, solo cuando alguna llega más allá de esa fecha: lo que empezó ahí sigue años después. */
export function dudasDe(l: readonly Duda[] | undefined, lat: number, lon: number, antes?: Periodo, despues?: Periodo): Duda[] {
  const x = vuelta(lon);
  return (l ?? []).filter(({ caja: [s, o, n, e], desde }) => lat >= s && lat <= n && x >= o && x <= e && (!antes || !despues || Math.max(antes.a, despues.a) > +desde.slice(0, 4)));
}

/** Cuánta medición de verdad hay detrás de un año: estación de temperatura a 250 km o menos, o pluviómetros dentro del cuadro. */
export function apoyo(clave: "temperatura" | "lluvia", c: Cuadro, lugar: Archivo): { anual: Anual; tierra: number | null } | null {
  const t = lugar.tabla(clave === "temperatura" ? "temperatura-cerca" : "lluvia-pluviometros");
  if (!t || t.anio0 === null) return null;
  return { anual: { anio0: t.anio0, v: t.v.subarray(c.fila * t.columnas, (c.fila + 1) * t.columnas) }, tierra: clave === "temperatura" ? (lugar.tabla("temperatura-tierra")?.v[c.fila] ?? 0) / 10 : null };
}

// ------------------------------------------------------------------ dos épocas

export interface Promedio { valor: number; /** Años con dato. */ anios: number; /** Años del período. */ de: number; /** ¿Alcanza para decir un promedio? */ alcanza: boolean; /** Varianza entre años. */ varianza: number }

/** Hace falta 80 % de los años y no más de tres seguidos sin dato: la regla de la OMM para sus promedios (N.º 100, 4.8.4). */
export function promedio(s: Anual, p: Periodo): Promedio {
  let n = 0, t = 0, t2 = 0, racha = 0, peor = 0;
  for (let a = p.de; a <= p.a; a++) {
    const x = s.v[a - s.anio0] ?? NaN;
    if (x === x) { n++; t += x; t2 += x * x; racha = 0; } else peor = Math.max(peor, ++racha);
  }
  const m = n ? t / n : NaN, de = p.a - p.de + 1;
  return { valor: m, anios: n, de, alcanza: n >= 0.8 * de && peor <= 3, varianza: n > 1 ? Math.max(0, (t2 - n * m * m) / (n - 1)) : NaN };
}

/** Valor de t que deja 2,5 % a cada lado, según los grados de libertad. */
export function t95(gl: number): number {
  const T = [12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23, 2.2, 2.18, 2.16, 2.14, 2.13, 2.12, 2.11, 2.1, 2.09, 2.09, 2.08, 2.07, 2.07, 2.06, 2.06, 2.06, 2.05, 2.05, 2.05, 2.04];
  return gl < 1 ? Infinity : gl >= 30 ? 1.96 + 2.4 / gl : T[Math.floor(gl) - 1];
}

export interface Comparacion {
  antes: Promedio; despues: Promedio;
  /** Después menos antes, en la unidad de la serie. NaN si a una de las dos épocas no le alcanza. */
  diferencia: number;
  /** Cuánto es eso en porcentaje de lo de antes. NaN si no se pidió: solo tiene sentido en lo que se suma (lluvia, fuego, sismos). */
  porcentaje: number;
  /** ¿Se sale de lo que cambia normalmente de un año a otro? null: no hay años suficientes para decirlo. */
  distinto: boolean | null;
}

/**
 * Dos épocas frente a frente. La diferencia siempre va con su contexto: si cabe en el vaivén normal entre un año y otro (prueba
 * de Welch al 95 %), no es un cambio que se pueda afirmar. Con menos de 5 años por lado no se dice nada.
 */
export function compara(s: Anual, antes: Periodo, despues: Periodo, conPorcentaje = false): Comparacion {
  const a = promedio(s, antes), b = promedio(s, despues), hay = a.alcanza && b.alcanza, d = hay ? b.valor - a.valor : NaN;
  const ea = a.varianza / a.anios, eb = b.varianza / b.anios, e = Math.sqrt(ea + eb);
  const gl = (ea + eb) ** 2 / (ea ** 2 / (a.anios - 1) + eb ** 2 / (b.anios - 1));
  const distinto = !hay || a.anios < 5 || b.anios < 5 ? null : e === 0 ? d !== 0 : Math.abs(d) > t95(gl) * e;
  return { antes: a, despues: b, diferencia: d, porcentaje: conPorcentaje && hay && a.valor > 0 ? (100 * d) / a.valor : NaN, distinto };
}

/** Qué lugar ocupa un año entre todos los que tienen dato: 1 es el más alto. */
export function puesto(s: Anual, anio: number): { puesto: number; de: number } | null {
  const x = s.v[anio - s.anio0], v = Array.from(s.v).filter((y) => y === y);
  return x === x && x !== undefined ? { puesto: v.filter((y) => y > x).length + 1, de: v.length } : null;
}

// ------------------------------------------------------------------ el mapa de un año

export interface Mapa { paso: number; filas: number; columnas: number; v: Float64Array }

/** El planeta en un año. Lluvia: porcentaje de lo normal de 1951 a 1980. Fuego: km² quemados. Lo demás, en su unidad. */
export function mapaDe(archivo: Archivo, anio: number | Clave): Mapa | null {
  const t = archivo.tabla(String(anio));
  return t && { paso: 180 / t.filas, filas: t.filas, columnas: t.columnas, v: t.v };
}
export function enMapa(m: Mapa, lat: number, lon: number): number {
  const [f, c] = celda(m.paso, lat, lon);
  return m.v[f * m.columnas + c];
}

/** Promedio de un período desde el archivo de décadas: solo si son décadas enteras. Pide 80 % de los años en cada cuadro. */
export function mapaEpoca(decadas: Archivo, p: Periodo): Mapa | null {
  const d = (decadas.cabecera.decadas as [number, number][]).filter(([a, b]) => a >= p.de && b <= p.a);
  if (!d.length || d[0][0] !== p.de || d[d.length - 1][1] !== p.a) return null;
  let sale: Mapa | null = null, n: Float64Array | null = null;
  for (const [a] of d) {
    const x = mapaDe(decadas, a)!, k = decadas.tabla(`n-${a}`)!.v;
    sale ??= { ...x, v: new Float64Array(x.v.length) };
    n ??= new Float64Array(x.v.length);
    for (let i = 0; i < k.length; i++) if (k[i] > 0) { sale.v[i] += x.v[i] * k[i]; n[i] += k[i]; }
  }
  const pide = 0.8 * (p.a - p.de + 1);
  sale!.v.forEach((x, i) => { sale!.v[i] = n![i] >= pide ? x / n![i] : NaN; });
  return sale;
}

/** Diferencia entre dos mapas: sin dato si falta en cualquiera de los dos. */
export const resta = (despues: Mapa, antes: Mapa): Mapa => ({ ...despues, v: despues.v.map((x, i) => x - antes.v[i]) });

/** Promedio del mapa pesado por superficie: un cuadro del ecuador vale más que uno del polo. */
export function promedioMapa(m: Mapa): { valor: number; cubierto: number } {
  let t = 0, w = 0, todo = 0;
  for (let f = 0; f < m.filas; f++) {
    const a = Math.sin((90 - f * m.paso) * RAD) - Math.sin((90 - (f + 1) * m.paso) * RAD);
    for (let c = 0; c < m.columnas; c++) { const x = m.v[f * m.columnas + c]; todo += a; if (x === x) { t += a * x; w += a; } }
  }
  return { valor: w ? t / w : NaN, cubierto: w / todo };
}

// ------------------------------------------------------------------ sismos

export interface Sismo { /** Días desde el 1 de enero de 1900, en hora universal. */ dia: number; anio: number; fecha: string; lat: number; lon: number; /** Km bajo el suelo; NaN si no se sabe. */ hondura: number; magnitud: number; /** Km hasta el punto. */ km: number }

const fechaDe = (dia: number): string => new Date(Date.UTC(1900, 0, 1) + dia * 86_400_000).toISOString().slice(0, 10);

function sismosDe(a: Archivo | null, lat: number, lon: number, radio: number, sale: Sismo[]): void {
  const [d, la, lo, h, m] = ["dia", "lat", "lon", "hondura", "magnitud"].map((x) => a?.tabla(`sismos-${x}`)?.v);
  if (!d || !la || !lo || !h || !m) return;
  for (let i = 0; i < d.length; i++) {
    const q = km(lat, lon, la[i], lo[i]);
    if (q > radio) continue;
    const fecha = fechaDe(d[i]);
    sale.push({ dia: d[i], anio: +fecha.slice(0, 4), fecha, lat: la[i], lon: vuelta(lo[i]), hondura: h[i], magnitud: Math.round(m[i] * 10) / 10, km: q });
  }
}
/** Los de magnitud 5 o más a `radio` km o menos (300 como máximo: es lo que trae la tesela), del más antiguo al más nuevo. */
export function sismosCerca(lat: number, lon: number, radio: number, lugar: Archivo, reciente: Archivo | null = null): Sismo[] {
  const sale: Sismo[] = [];
  for (const a of [lugar, reciente]) sismosDe(a, lat, lon, Math.min(300, radio), sale);
  return sale;
}
/** Todos los de un archivo de mapa (magnitud 6 o más). */
export function sismosDelMapa(a: Archivo): Sismo[] { const s: Sismo[] = []; sismosDe(a, 0, 0, Infinity, s); return s; }

/** Cuántos por año, desde la magnitud y entre los años que se pidan. Aquí el cero sí es cero: no hubo ninguno en el catálogo. */
export function sismosPorAnio(s: readonly Sismo[], desde: number, p: Periodo): Anual {
  const v = new Float64Array(p.a - p.de + 1);
  for (const x of s) if (x.magnitud >= desde && x.anio >= p.de && x.anio <= p.a) v[x.anio - p.de]++;
  return { anio0: p.de, v };
}

// ------------------------------------------------------------------ estaciones y pozos

export interface Estacion { id: string; nombre: string; lat: number; lon: number; alt: number; km: number; serie: Mensual; /** Por año: 1 oficial de Chile, 2 NOAA, 3 mezcla. Solo lluvia. */ fuente: Anual | null }

/** Las estaciones de la tesela a `radio` km o menos, de la más cercana a la más lejana. Más lejos ya es otro clima. */
export function estaciones(que: "lluvia" | "temperatura", lat: number, lon: number, lugar: Archivo, reciente: Archivo | null = null, radio = 100): Estacion[] {
  const lista = (a: Archivo | null) => (a?.cabecera[`estaciones-${que}`] ?? []) as [string, string, number, number, number][];
  const nuevas = lista(reciente), f = lugar.tabla("estacion-lluvia-fuente");
  return lista(lugar).flatMap(([id, nombre, la, lo, alt], i) => {
    const s = une(fila(lugar, `estacion-${que}`, i), fila(reciente, `estacion-${que}`, nuevas.findIndex((x) => x[0] === id)));
    const fuente = que === "lluvia" && f && f.anio0 !== null ? { anio0: f.anio0, v: f.v.subarray(i * f.columnas, (i + 1) * f.columnas) } : null;
    return s ? [{ id, nombre, lat: la, lon: lo, alt, km: km(lat, lon, la, lo), serie: s, fuente }] : [];
  }).filter((e) => e.km <= radio).sort((a, b) => a.km - b.km);
}

export interface Pozo { id: string; lat: number; lon: number; cuenca: string; km: number; /** Metros desde el suelo hasta el agua: más es más hondo. */ hondura: Anual }

export function pozosCerca(lat: number, lon: number, radio: number, lugar: Archivo): Pozo[] {
  const t = lugar.tabla("pozos"), l = (lugar.cabecera.pozos ?? []) as [string, number, number, string][];
  if (!t || t.anio0 === null) return [];
  return l.map(([id, la, lo, cuenca], i) => ({ id, lat: la, lon: lo, cuenca, km: km(lat, lon, la, lo), hondura: { anio0: t.anio0!, v: t.v.subarray(i * t.columnas, (i + 1) * t.columnas) } })).filter((p) => p.km <= radio).sort((a, b) => a.km - b.km);
}

/** Metros por año que baja (positivo) o sube (negativo) el agua: la mediana de las pendientes entre todos los pares de años (Theil-Sen). */
export function pendiente(s: Anual, p: Periodo, minimo = 8): number {
  const x: number[] = [], y: number[] = [], m: number[] = [];
  for (let a = p.de; a <= p.a; a++) { const v = s.v[a - s.anio0]; if (v === v && v !== undefined) { x.push(a); y.push(v); } }
  if (x.length < minimo) return NaN;
  for (let i = 0; i < x.length; i++) for (let j = i + 1; j < x.length; j++) m.push((y[j] - y[i]) / (x[j] - x[i]));
  return mediana(m);
}
export function mediana(v: number[]): number {
  if (!v.length) return NaN;
  const s = [...v].sort((a, b) => a - b), k = s.length >> 1;
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
}
/** De los pozos cercanos con años suficientes, en cuántos bajó el agua más de 10 cm por año y en cuántos subió. `usa`: del primer al último año que entró en la cuenta. */
export function pozosQueBajan(l: readonly Pozo[], p: Periodo): { con: number; bajan: number; suben: number; mediana: number; usa: Periodo | null } {
  const d: number[] = [], usa = { de: Infinity, a: -Infinity };
  for (const { hondura: h } of l) {
    const x = pendiente(h, p);
    if (x !== x) continue;
    d.push(x);
    for (let a = p.de; a <= p.a; a++) { const v = h.v[a - h.anio0]; if (v === v && v !== undefined) { usa.de = Math.min(usa.de, a); usa.a = Math.max(usa.a, a); } }
  }
  return { con: d.length, bajan: d.filter((x) => x > 0.1).length, suben: d.filter((x) => x < -0.1).length, mediana: mediana(d), usa: d.length ? usa : null };
}
