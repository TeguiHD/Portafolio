import { readFileSync, readdirSync } from "node:fs";
const D = "tests/e2e/muestras-cortes/", nombres = readdirSync(D);
export const horas = JSON.parse(readFileSync(`${D}horas.json`, "utf8")) as Record<string, number>;
/** Copia recortada de lo que la fuente mandó el 29-12-2026, o `null`. */
export const muestra = (id: string): string | null => { const n = nombres.find((x) => x.replace(/\.\w+$/, "") === id); return n ? readFileSync(D + n, "utf8") : null; };
export const MIN = (s: string) => Math.floor(Date.parse(s) / 60_000);
/** Avisos vistos y cortes que salen de cada muestra, revisados a mano contra el archivo. */
export const ESPERA: Record<string, [vistos: number, cortes: number]> = {"es-dgt":[7,5],"es-madrid":[4,4],"fr-bison":[7,5],"nl-ndw":[7,5],"be-vl":[5,3],"lu-cita":[2,0],"fi-digi":[4,2],"is-irca":[4,2],"gb-tfl":[6,5],"ca-bc":[7,5],"ca-qc":[7,5],"ca-toronto":[3,1],"us-ca-07":[7,5],"us-ia":[10,4],"nz-nzta":[5,3],"au-wa":[5,3],"hk-td":[1,1],"us-md":[4,3],"us-mo":[5,4],"us-mn":[4,2],"us-ks":[7,7],"us-in":[5,3],"us-nd":[3,1],"ar-rutas":[10,8],"ar-pasos":[8,0]};
