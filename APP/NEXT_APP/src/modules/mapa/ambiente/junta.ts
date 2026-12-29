/** Une lo que contestó cada red con lo de la vuelta anterior. Una red caída conserva lo suyo hasta que envejece, y se nombra; nunca queda en cero. */
import { paisDe, paisesCerca } from "../pais/paises";
import type { Pedir } from "../servidor/red";
import type { Minuto } from "../tipos";
import { DESAGUES, MEDIDAS, pideDesagues, REDES } from "./fuentes";
import { EDAD, type Ambiente, type Fuente, type Lugar, type Que } from "./tipos";

/** En la costa y en las islas chicas el mapa no calza con el metro: hasta aquí se acepta el país más cercano. */
const MARGEN_KM = 25, FRONTERA_KM = 3;
/** Téléray es francesa y tiene estaciones afuera: pegada a la frontera, es de Francia. */
const deTeleray = (la: number, lo: number) => (paisesCerca(la, lo, FRONTERA_KM).includes("FR") ? "FR" : paisDe(la, lo, MARGEN_KM));
export interface Toma { lugares: Lugar[]; sensores?: number; mudos?: number }
export async function toma(p: Pedir, ahoraMs: number): Promise<Map<string, Toma | Error>> {
    const t = Math.floor(ahoraMs / 60_000), r = new Map<string, Toma | Error>();
    const guarda = async (id: string, f: () => Promise<Toma>) => { try { r.set(id, await f()); } catch (e) { r.set(id, e instanceof Error ? e : new Error("falla")); } };
    // De a una: dos respuestas grandes a la vez no caben en la memoria de este paso.
    for (const m of MEDIDAS) await guarda(m.id, async () => ({ lugares: (await m.pide(p, ahoraMs)).flatMap((x): Lugar[] => { const pais = m.pais ?? deTeleray(x.la, x.lo); return pais ? [{ ...x, k: `${m.id}:${x.k}`, p: pais, f: m.id }] : []; }) }));
    for (const d of DESAGUES) await guarda(d.id, async () => { const { vierten, sensores, mudos } = await pideDesagues(p, d); return { sensores, mudos, lugares: vierten.map((x): Lugar => ({ k: `${d.id}:${x.k}`, n: x.n, la: x.la, lo: x.lo, p: "GB", x: Math.max(0, t - x.desde), t: x.t, f: d.id })) }; });
    return r;
}
const VACIO: Record<Que, Lugar[]> = { aire: [], radiacion: [], vertidos: [] };
export function junta(antes: Ambiente | null, tomas: ReadonlyMap<string, Toma | Error>, ahora: Minuto): { x: Ambiente; fallas: string[] } {
    const lugares: Record<Que, Lugar[]> = structuredClone(VACIO), fallas: string[] = [];
    const fuentes = REDES.map((r): Fuente => {
        const v = tomas.get(r.id), previa = antes?.fuentes.find((f) => f.id === r.id), base = { id: r.id, que: r.que, nombre: r.nombre, url: r.url, licencia: r.licencia };
        // Una hora por delante del reloj es un dato mal fechado; una vieja ya no cuenta lo de ahora.
        const vale = (l: readonly Lugar[]) => l.filter((x) => x.t <= ahora + 10 && ahora - x.t <= EDAD[r.que]);
        const cae = !v || v instanceof Error, suyos = vale(cae ? (antes?.lugares[r.que].filter((x) => x.f === r.id) ?? []) : v.lugares);
        if (cae) fallas.push(`${r.id}: ${v instanceof Error ? v.message : "no se pidió"}`);
        lugares[r.que].push(...suyos);
        const hasta = suyos.reduce<Minuto | null>((m, x) => (m === null || x.t > m ? x.t : m), null);
        return { ...base, hasta: hasta ?? (cae ? previa?.hasta ?? null : r.que === "vertidos" ? ahora : null), revisado: cae ? previa?.revisado ?? null : ahora, falla: cae,
            ...(r.que === "vertidos" && (cae ? { sensores: previa?.sensores, mudos: previa?.mudos } : { sensores: v.sensores, mudos: v.mudos })) };
    });
    return { x: { hecho: ahora, fuentes, lugares, ayer: null }, fallas };
}
