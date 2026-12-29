/** En qué país cae un punto, y qué parte del mapa encuadra a cada uno. Las formas son de Natural Earth (scripts/mundo/paises.mjs); no pasan al navegador. */
import archivo from "../datos/paises.json" with { type: "json" };
import { Comunas, type ArchivoComunas } from "../geo";

/** Oeste, sur, este y norte, en grados. */
export type Caja = readonly [o: number, s: number, e: number, n: number];
const cajas = archivo.cajas as unknown as Record<string, Caja>;
const formas = new Comunas(archivo as unknown as ArchivoComunas);
const iso = (n: string) => (n === "Antártica" ? "AQ" : n);

export const esPais = (x: string): boolean => /^[A-Z]{2}$/.test(x) && Object.hasOwn(cajas, x);
export const cajaDe = (x: string): Caja | null => (esPais(x) ? cajas[x]! : null);
/** El país del punto. Si cae en el agua a menos de `margenKm`, el más cercano; vacío si no hay. */
export const paisDe = (la: number, lo: number, margenKm = 8): string => iso(formas.de(la, lo, margenKm)?.n ?? "");
/** Los países que quedan a menos de `margenKm`: puede ser más de uno. */
export const paisesCerca = (la: number, lo: number, margenKm: number): string[] => formas.todas(la, lo, margenKm).map((x) => iso(x.n));
