"use client";

import { useEffect, useState } from "react";
import { abreGz } from "@/lib/abrir-gz";
import { nodoDe } from "../capas";
import type { Comunas } from "../geo";
import type { Formas } from "./zonas";
import type { Aire, CabeceraTiempo, ClaveCapa, Hoy, Luz, Medido, Rios, SerieTiempo, Sismos } from "../tipos";
import { abreCampo, type Campo } from "./malla";

const CADA = 5 * 60_000;
/** Lo que falló se dice de inmediato y se vuelve a pedir solo, cada vez más espaciado. */
const OTRA_VEZ = [15_000, 60_000], CAMPO_OTRA_VEZ = [5_000, 20_000];
export interface Recibido { hoy?: Hoy | null; aire?: Aire | null; luz?: Luz | null; rios?: Rios | null; sismos?: Sismos | null; medido?: Medido | null; tiempo?: CabeceraTiempo | null }

/** Escritas enteras: así se encuentran buscando, y la prueba de seguridad ve que ninguna sobra. */
const RUTAS = { hoy: "/api/mapa/hoy", aire: "/api/mapa/aire", luz: "/api/mapa/luz", rios: "/api/mapa/rios", sismos: "/api/mapa/sismos", medido: "/api/mapa/medido", tiempo: "/api/mapa/tiempo" } as const;

async function pide<T>(ruta: string, s: AbortSignal): Promise<T> {
    const r = await fetch(ruta, { signal: s });
    if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
    return (await r.json()) as T;
}

/** Las seis fuentes llegan casi juntas, y cada una obligaba a armar la columna y dibujar el mapa de nuevo. Lo que llega en este rato va en un solo cambio. */
const JUNTAS = 120;
export function agrupa<T>(aplica: (f: (a: T) => T) => void, ms = JUNTAS): { pon: (f: (a: T) => T) => void; para: () => void } {
    let espera: ((a: T) => T)[] = [], reloj: ReturnType<typeof setTimeout> | undefined;
    return {
        pon(f) { espera.push(f); reloj ??= setTimeout(() => { const l = espera; espera = []; reloj = undefined; aplica((a) => l.reduce((x, g) => g(x), a)); }, ms); },
        para() { clearTimeout(reloj); espera = []; },
    };
}

/** Lo que pasa hoy. Cada fuente llega por su lado: si una falla, las demás siguen. Se renueva sola mientras la página está a la vista. */
export function useHoy(): Recibido {
    const [d, setD] = useState<Recibido>({});
    useEffect(() => {
        const fin = new AbortController(), cambios = agrupa<Recibido>(setD);
        const toca = new Map<string, number>(), fallas = new Map<string, number>();
        const trae = () => {
            if (document.hidden) return;
            for (const k of Object.keys(RUTAS) as (keyof typeof RUTAS)[]) {
                if (Date.now() < (toca.get(k) ?? 0)) continue;
                toca.set(k, Date.now() + CADA);
                pide<NonNullable<Recibido[typeof k]>>(RUTAS[k], fin.signal).then((v) => { fallas.delete(k); cambios.pon((a) => ({ ...a, [k]: v })); }, () => {
                    if (fin.signal.aborted) return;
                    const n = fallas.get(k) ?? 0;
                    fallas.set(k, n + 1); toca.set(k, Date.now() + (OTRA_VEZ[n] ?? CADA));
                    // Lo que ya se había recibido se queda, con su hora.
                    cambios.pon((a) => ({ ...a, [k]: a[k] ?? null }));
                });
            }
        };
        trae();
        const reloj = setInterval(trae, 5_000);
        document.addEventListener("visibilitychange", trae);
        return () => { fin.abort(); cambios.para(); clearInterval(reloj); document.removeEventListener("visibilitychange", trae); };
    }, []);
    return d;
}

const guardados = new Map<string, Promise<Campo>>();
/** Un campo del pronóstico a una hora. Se guarda: mover la hora de ida y vuelta no lo vuelve a pedir. */
export function campo(t: CabeceraTiempo, k: ClaveCapa, h: number): Promise<Campo> {
    const ruta = `/api/mapa/tiempo/${t.v}/${k}-${h}.gz`, ya = guardados.get(ruta);
    if (ya) return ya;
    const p = fetch(ruta).then(async (r) => { if (!r.ok) throw new Error(`${k}: ${r.status}`); return abreCampo(t, t.capas.find((c) => c.k === k)!, (await abreGz(r)).buffer); });
    guardados.set(ruta, p);
    p.catch(() => guardados.delete(ruta));
    if (guardados.size > 80) guardados.delete(guardados.keys().next().value!);
    return p;
}

/** Null mientras no llega o si falló; el anterior se queda a la vista mientras viene el nuevo. */
export function useCampo(t: CabeceraTiempo | null | undefined, k: ClaveCapa, h: number, hace = true): Campo | null | undefined {
    const [r, setR] = useState<{ k: ClaveCapa; c: Campo | null }>();
    useEffect(() => {
        if (!hace || t === undefined) return;
        let vivo = true, reloj: ReturnType<typeof setTimeout> | undefined;
        const trae = (n: number) => {
            (t ? campo(t, k, h) : Promise.reject(new Error("sin pronóstico"))).then((c) => vivo && setR({ k, c }), () => {
                if (!vivo) return;
                setR({ k, c: null });
                if (t && n < CAMPO_OTRA_VEZ.length) reloj = setTimeout(() => trae(n + 1), CAMPO_OTRA_VEZ[n]);
            });
        };
        trae(0);
        return () => { vivo = false; clearTimeout(reloj); };
    }, [t, k, h, hace]);
    // Mientras llega otra hora sigue la anterior, para que no parpadee. Lo de otra capa no: serían milímetros leídos como grados.
    return r?.k === k ? r.c : undefined;
}

/** Las próximas 48 horas del nodo más cercano a un lugar. Undefined mientras llega; null si falló o si queda fuera de la malla. */
export function useSerie(t: CabeceraTiempo | null | undefined, lugar: { la: number; lo: number } | null): SerieTiempo | null | undefined {
    const nodo = t && lugar ? nodoDe(t, lugar.la, lugar.lo) : -1, clave = t && nodo >= 0 ? `${RUTAS.tiempo}?v=${t.v}&nodo=${nodo}` : "";
    const [r, setR] = useState<{ clave: string; s: SerieTiempo | null }>();
    useEffect(() => {
        if (!clave) return;
        const fin = new AbortController();
        pide<SerieTiempo>(clave, fin.signal).then((s) => setR({ clave, s }), () => { if (!fin.signal.aborted) setR({ clave, s: null }); });
        return () => fin.abort();
    }, [clave]);
    if (!clave) return t === undefined ? undefined : null;
    return r?.clave === clave ? r.s : undefined;
}

export interface Limites { comunas: Comunas; formas: Formas }
let limites: Promise<Limites> | undefined;
/** Los límites de las comunas pesan 200 KB: llegan después de lo demás. La comuna se busca aquí mismo, sin contarle a nadie dónde se tocó. */
export const traeLimites = (): Promise<Limites> => (limites ??= Promise.all([import("../geo"), import("./zonas"), import("../datos/comunas.json")]).then(([g, z, d]) => ({ comunas: new g.Comunas(d.default), formas: new z.Formas(d.default) }), (e) => { limites = undefined; throw e; }));
