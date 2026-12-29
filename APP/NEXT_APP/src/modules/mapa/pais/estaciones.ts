/** Los aeropuertos del mundo que informan el tiempo, con el nombre de su ciudad (scripts/mundo/paises.mjs). No pasa al navegador. */
import archivo from "../datos/estaciones-mundo.json" with { type: "json" };

export type EstacionMundo = readonly [k: string, n: string, la: number, lo: number, iso: string, /** 3, una ciudad de un millón; 0, sin ciudad cerca. */ p: number];
export const ESTACIONES_MUNDO = archivo as unknown as readonly EstacionMundo[];
const por = new Map<string, EstacionMundo[]>();
for (const e of ESTACIONES_MUNDO) { const l = por.get(e[4]); if (l) l.push(e); else por.set(e[4], [e]); }
export const estacionesDe = (iso: string): readonly EstacionMundo[] => por.get(iso) ?? [];
