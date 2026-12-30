import "server-only";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import publicadas from "./fichas.json" with { type: "json" };
import { ENTRADAS, esAparte, PARA_APRENDER, type Ficha } from "./tipos";

/**
 * Las fichas del manual. Las de salud y de leyes entran al repositorio cuando ya las leyó quien tiene que leerlas (scripts/manual/traer.mjs).
 * Con MANUAL_BORRADORES, una carpeta fuera del repositorio, se ven también las demás: sirve para revisarlas y nunca se define en el sitio público.
 */
const orden = [...ENTRADAS, ...PARA_APRENDER].flatMap((e) => e.fichas), puesto = (id: string) => { const i = orden.indexOf(id); return i < 0 ? 999 : i; };
function borradores(): Ficha[] {
    const de = process.env.MANUAL_BORRADORES; if (!de) return [];
    return readdirSync(de).filter((n) => /^[a-z-]+\.json$/.test(n)).map((n) => ({ ...(JSON.parse(readFileSync(join(de, n), "utf8")) as Ficha), revisada: "2026-12-29", borrador: true as const }));
}
const listas = publicadas as unknown as Ficha[];
export const FICHAS: readonly Ficha[] = [...listas, ...borradores().filter((b) => !listas.some((f) => f.id === b.id))].sort((a, b) => puesto(a.id) - puesto(b.id));
/** Las del buscador de urgencias y las que se leen con tiempo. */
export const [URGENTES, CON_TIEMPO] = [FICHAS.filter((f) => !esAparte(f.id)), FICHAS.filter((f) => esAparte(f.id))];
export const ficha = (id: string) => FICHAS.find((f) => f.id === id);
