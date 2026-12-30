/**
 * Lo que se baja en CSV. Puro, y se arma en el navegador con lo que ya se bajó para la pantalla: los números son los mismos.
 *
 * Una planilla ejecuta como fórmula toda celda que parta con = + − @. Los textos de estos archivos vienen de catálogos ajenos (el
 * nombre de una estación, por ejemplo), así que todo texto pasa por la misma defensa. Un número es número: nunca lleva apóstrofo.
 */
import { anual, deMes, dudasDe, estaciones, mensual, sismosCerca, tesela, valor, type Archivo, type Clave, type Duda, type Mensual } from "./lector";

export type Celda = string | number | null | undefined;
export interface Formato { separador: ";" | ","; decimal: "," | "."; bom: boolean; fin: "\r\n" | "\n" }
/** Para abrir con doble clic en una planilla en español. */
export const PLANILLA: Formato = { separador: ";", decimal: ",", bom: true, fin: "\r\n" };
/** Para un programa: comas y punto decimal (RFC 4180). */
export const DATOS: Formato = { separador: ",", decimal: ".", bom: false, fin: "\r\n" };

/** Lo que una planilla puede tomar por fórmula: = + − @ y sus variantes anchas, aunque lleguen después de espacios, tabuladores, saltos o apóstrofos. Un apóstrofo adelante no cambia la respuesta: así se puede quitar al leer de vuelta. */
const PELIGRO = /^[\s'\u00a0\u200b-\u200f\u2060\ufeff]*[=+\-@\uff1d\uff0b\uff0d\uff20\u2212\ufe62\ufe63\ufe66\ufe6b]|^'*[\t\r\n]/;

/** Un número con sus decimales fijos. Lo que no es un número de verdad queda vacío: sin dato. */
export function numero(x: number, decimales: number, f: Formato): string {
  if (!Number.isFinite(x)) return "";
  const t = x.toFixed(decimales), s = /^-0(\.0*)?$/.test(t) ? t.slice(1) : t;
  return f.decimal === "," ? s.replace(".", ",") : s;
}
export function celda(x: Celda, f: Formato, decimales = 0): string {
  if (x === null || x === undefined) return "";
  if (typeof x === "number") return numero(x, decimales, f);
  const t = PELIGRO.test(x) ? `'${x}` : x;
  return /[";,\r\n\t]/.test(t) || t !== x || /^\s|\s$/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
}

/**
 * Una nota ocupa una sola celda. Con comas de separador va pelada (sin comas ni comillas adentro): así pandas, R y compañía la saltan
 * con su opción de comentarios. En la de planilla va entre comillas, como cualquier texto.
 */
export function nota(x: string, f: Formato): string {
  const t = `# ${x.replace(/[\r\n]+/g, " ")}`;
  return f.separador === "," ? t.replace(/(\d),(\d)/g, "$1.$2").replaceAll(",", ";").replaceAll('"', "”") : celda(t, f);
}

export interface Columna { nombre: string; decimales?: number }
/** El archivo entero. Las notas van arriba, cada una en su fila, partiendo con #. */
export function escribe(notas: readonly string[], columnas: readonly Columna[], filas: Iterable<readonly Celda[]>, f: Formato): string {
  const s: string[] = notas.map((n) => nota(n, f));
  s.push(columnas.map((c) => celda(c.nombre, f)).join(f.separador));
  for (const fila of filas) s.push(columnas.map((c, i) => celda(fila[i], f, c.decimales)).join(f.separador));
  return (f.bom ? "\ufeff" : "") + s.join(f.fin) + f.fin;
}

/** Lee de vuelta: celdas de texto, sin el apóstrofo de la defensa. Es para comprobar y para volver a cargar un archivo nuestro. */
export function lee(texto: string, f: Formato): string[][] {
  const t = texto.replace(/^\ufeff/, ""), sale: string[][] = [];
  let fila: string[] = [], c = "", dentro = false, citada = false;
  const cierra = () => { fila.push(citada && c.startsWith("'") && PELIGRO.test(c.slice(1)) ? c.slice(1) : c); c = ""; citada = false; };
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (dentro) { if (x !== '"') c += x; else if (t[i + 1] === '"') { c += x; i++; } else dentro = false; }
    else if (x === '"') { dentro = true; citada = true; }
    else if (x === f.separador) cierra();
    else if (x === "\n" || (x === "\r" && t[i + 1] === "\n")) { cierra(); sale.push(fila); fila = []; if (x === "\r") i++; }
    else c += x;
  }
  if (c || citada || fila.length) { cierra(); sale.push(fila); }
  return sale;
}

// ------------------------------------------------------------------ el CSV de un lugar

export interface Fuente { nombre: string; enlace: string; licencia: string; cita: string }
export interface Indice { cierre: number; series: Record<string, { nombre: string; que: string; unidad: string; hasta: string; fuentes: string[]; publicado: string; /** false: no pasó su prueba y no se muestra ni se baja. */ mostrar?: boolean; dudas?: Duda[] }>; fuentes: Record<string, Fuente> }

/** Las columnas del CSV de un lugar. El nombre dice la unidad: se entiende aunque alguien borre el encabezado. */
const COLUMNAS: [Clave, string, number][] = [
  ["temperatura", "temperatura_diferencia_c", 2], ["lluvia", "lluvia_mm", 1], ["agua", "agua_en_el_suelo_cm", 1], ["subterranea", "agua_subterranea_cm", 1], ["fuego", "superficie_quemada_km2", 1],
];
const grados = (x: number, pos: string, neg: string): string => `${Math.abs(x).toFixed(2).replace(".", ",")}° ${x < 0 ? neg : pos}`;
export const lugarEscrito = (lat: number, lon: number): string => `${grados(lat, "N", "S")}, ${grados(lon, "E", "O")}`;
/** Solo números y letras: nada de lo que escriba una persona llega al nombre del archivo. */
export const nombreArchivo = (que: "meses" | "sismos" | "paisaje", lat: number, lon: number): string => `planeta-${que}_${lat.toFixed(2)}_${lon.toFixed(2)}.csv`;

const notasDe = (i: Indice, claves: readonly string[]): string[] => {
  const f = [...new Set(claves.flatMap((k) => i.series[k].fuentes))];
  return f.map((k) => `Fuente: ${i.fuentes[k].nombre}. ${i.fuentes[k].enlace} Licencia: ${i.fuentes[k].licencia}. Cita: ${i.fuentes[k].cita}`);
};

/** Sin el archivo de lo reciente no se sabe qué pasó después del último año cerrado: no va, y se dice. */
const sinLoReciente = (i: Indice): string => `No se pudo bajar lo más reciente: este archivo llega hasta diciembre de ${i.cierre}.`;

/** Lo que muestra la página cuando no es lo más cercano: sus estaciones y, en la costa, el cuadro vecino con el agua. */
export interface Elegido { lluvia?: string; temperatura?: string; vecino?: Archivo | null }

/** Mes a mes, todo lo que hay de un lugar: una fila por mes y una columna por serie, más una estación de cada tipo. */
export function csvDeMeses(lat: number, lon: number, lugar: Archivo, reciente: Archivo | null, indice: Indice, hoy: string, f: Formato, elegido: Elegido = {}): string {
  const s: { nombre: string; decimales: number; serie: Mensual; nota: string }[] = [], claves: string[] = [];
  for (const [clave, nombre, decimales] of COLUMNAS) {
    const x = indice.series[clave]?.mostrar === false ? null : mensual(clave, lat, lon, lugar, reciente) ?? (clave === "agua" && elegido.vecino ? mensual(clave, lat, lon, elegido.vecino) : null);
    if (!x) continue;
    claves.push(clave);
    s.push({ nombre, decimales, serie: x, nota: `${nombre}: ${indice.series[clave].que} Cuadro de ${x.cuadro.paso}° con centro en ${lugarEscrito(x.cuadro.lat, x.cuadro.lon)}${x.cuadro.corrido ? `, el más cercano con dato, a ${Math.round(x.cuadro.corrido)} km` : ""}.` });
  }
  for (const [que, nombre] of [["lluvia", "estacion_lluvia_mm"], ["temperatura", "estacion_temperatura_c"]] as const) {
    const l = estaciones(que, lat, lon, lugar, reciente), e = l.find((x) => x.id === elegido[que]) ?? l[0];
    if (!e) continue;
    if (!claves.includes("estaciones")) claves.push("estaciones");
    s.push({ nombre, decimales: 1, serie: e.serie, nota: `${nombre}: estación ${e.nombre}, a ${Math.round(e.km)} km y ${e.alt} m de altura.` });
  }
  const de = Math.min(...s.map((x) => x.serie.mes0)), a = Math.max(...s.map((x) => x.serie.mes0 + x.serie.v.length));
  const sismos = sismosCerca(lat, lon, 300, lugar, reciente), cuenta = new Map<number, number>();
  for (const q of sismos) if (q.magnitud >= 5.5) { const k = +q.fecha.slice(0, 4) * 12 + +q.fecha.slice(5, 7) - 1; cuenta.set(k, (cuenta.get(k) ?? 0) + 1); }
  // El mes del último sismo puede ir a la mitad: no se cuenta, porque su cero no sería un cero.
  const ini = 1980 * 12, fin = !reciente ? (indice.cierre + 1) * 12 : +indice.series.sismos.hasta.slice(0, 4) * 12 + +indice.series.sismos.hasta.slice(5, 7) - 1;
  const notas = [
    `Historia de un lugar, mes a mes. ${lugarEscrito(lat, lon)}. devnico.cl/planeta, bajado el ${hoy}`,
    ...(reciente ? [] : [sinLoReciente(indice)]),
    "Una celda vacía es un mes sin dato. Nunca es cero.",
    ...s.map((x) => x.nota),
    ...claves.flatMap((k) => dudasDe(indice.series[k].dudas, lat, lon).map((d) => `Cuidado con ${indice.series[k].nombre.toLowerCase()}: ${d.porque}`)),
    "sismos_m5_5_a_300_km: cuántos de magnitud 5,5 o más, desde 1980. Antes el catálogo no está completo. El mes en curso va vacío.",
    ...notasDe(indice, [...claves, "sismos"]),
  ];
  const columnas: Columna[] = [{ nombre: "fecha" }, { nombre: "anio" }, { nombre: "mes" }, ...s.map((x) => ({ nombre: x.nombre, decimales: x.decimales })), { nombre: "sismos_m5_5_a_300_km" }];
  const filas = function* (): Generator<Celda[]> {
    for (let k = de; k < Math.max(a, fin); k++) {
      const y = Math.floor(k / 12), m = (k % 12) + 1, v = s.map((x) => valor(x.serie, y, m)), t = k >= ini && k < fin ? cuenta.get(k) ?? 0 : null;
      if (t === null && v.every((x) => x !== x)) continue;
      yield [`${deMes(k)}-01`, y, m, ...v, t];
    }
  };
  return escribe(notas, columnas, filas(), f);
}

/** La lista de sismos de un lugar, del más nuevo al más antiguo. */
export function csvDeSismos(lat: number, lon: number, radio: number, desde: number, lugar: Archivo, reciente: Archivo | null, indice: Indice, hoy: string, f: Formato): string {
  const l = sismosCerca(lat, lon, radio, lugar, reciente).filter((x) => x.magnitud >= desde).reverse();
  return escribe([
    `Terremotos de magnitud ${String(desde).replace(".", ",")} o más a ${radio} km o menos de ${lugarEscrito(lat, lon)}. devnico.cl/planeta, bajado el ${hoy}`,
    ...(reciente ? [] : [sinLoReciente(indice)]),
    "Fecha en hora universal. Hondura vacía: no se conoce. Para comparar épocas usa magnitud 7 o más desde 1920, o 5,5 o más desde 1980: antes faltan instrumentos.",
    ...notasDe(indice, ["sismos"]),
  ], [{ nombre: "fecha_utc" }, { nombre: "magnitud", decimales: 1 }, { nombre: "hondura_km" }, { nombre: "latitud", decimales: 2 }, { nombre: "longitud", decimales: 2 }, { nombre: "distancia_km" }], l.map((x) => [x.fecha, x.magnitud, x.hondura, x.lat, x.lon, x.km]), f);
}
/** Un cuadro de 160 m que cambió. */
export interface Cambio { lat: number; lon: number; anio: number; seguro: number; km: number }
/** Lo marcado en el mapa de cambios cerca de un lugar, del más cercano al más lejano. */
export function csvDePaisaje(lat: number, lon: number, radio: number, cambios: readonly Cambio[], hoy: string, f: Formato): string {
  return escribe([
    `Cuadros de 160 por 160 metros donde el paisaje cambió, a ${radio} km o menos de ${lugarEscrito(lat, lon)}. devnico.cl/planeta, bajado el ${hoy}`,
    "Cada fila es el centro de un cuadro. El año es en el que se nota y puede errar en uno. La certeza va de 0 a 1. No dice qué cambió, y en campos de cultivo se equivoca seguido.",
    "No sirve para fijar límites de propiedad ni para fiscalizar: antes de usarlo hay que mirar el lugar.",
    "Fuente: AlphaEarth Foundations, de Google y Google DeepMind. https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_SATELLITE_EMBEDDING_V1_ANNUAL Licencia: CC BY 4.0. Cita: The AlphaEarth Foundations Satellite Embedding dataset is produced by Google and Google DeepMind.",
  ], [{ nombre: "latitud", decimales: 5 }, { nombre: "longitud", decimales: 5 }, { nombre: "anio" }, { nombre: "certeza", decimales: 2 }, { nombre: "distancia_km", decimales: 1 }], [...cambios].sort((a, b) => a.km - b.km).map((x) => [x.lat, x.lon, x.anio, x.seguro, x.km]), f);
}
export { anual, tesela };
