"use client";

import { useEffect, useMemo, useState } from "react";
import { abrirGz } from "@/lib/abrir-gz";
import type { Indicador } from "./filas";
import type { Diaria } from "./pasado";
import { aDia, type Modo, type Periodo, type Umbral } from "./periodos";

/** La bitácora: un archivo por indicador y año, con una fila por comuna y una columna por día. */
export interface Indice {
    hasta: string; comunas: number[];
    indicadores: Partial<Record<Indicador, { modo: Modo; umbral: Umbral; escala: number; desde: string; fuente: { n: string; url: string } }>>;
}
const RAIZ = "/mapa/bitacora/", SIN = -32768;
const anio = (d: number) => new Date(d * 86_400_000).getUTCFullYear(), enero = (y: number) => Date.UTC(y, 0, 1) / 86_400_000;

/** Undefined mientras llega; null si no hay bitácora: entonces no se ofrecen fechas. */
export function useIndice(): Indice | null | undefined {
    const [i, setI] = useState<Indice | null>();
    useEffect(() => {
        const fin = new AbortController();
        fetch(`${RAIZ}indice.json`, { signal: fin.signal }).then(async (r) => setI(r.ok ? ((await r.json()) as Indice) : null), () => { if (!fin.signal.aborted) setI(null); });
        return () => fin.abort();
    }, []);
    return i;
}

const guardados = new Map<string, Promise<Int16Array>>();
function trozo(k: Indicador, y: number): Promise<Int16Array> {
    const n = `${k}-${y}.gz`, ya = guardados.get(n);
    if (ya) return ya;
    const p = abrirGz(RAIZ + n).then((b) => new Int16Array(b.buffer as ArrayBuffer));
    guardados.set(n, p); p.catch(() => guardados.delete(n));
    return p;
}

/** Los indicadores, con los años que tocan los períodos pedidos. Undefined mientras llegan; null si un archivo no bajó. */
export function useDiarias(i: Indice | null | undefined, periodos: readonly Periodo[]): Partial<Record<Indicador, Diaria | null>> {
    const anios = [...new Set(periodos.flatMap((p) => { const l = []; for (let y = anio(p.de); y <= anio(p.a); y++) l.push(y); return l; }))].sort().join(" ");
    const [r, setR] = useState<{ clave: string; t: Map<string, Int16Array | null> }>({ clave: "", t: new Map() });
    useEffect(() => {
        if (!i || !anios) return;
        let vivo = true;
        for (const k of Object.keys(i.indicadores) as Indicador[]) {
            // Los años anteriores a su primer dato no se piden: no existen.
            const l = anios.split(" ").map(Number).filter((y) => y >= Number(i.indicadores[k]!.desde.slice(0, 4)) && y <= Number(i.hasta.slice(0, 4)));
            for (const y of l) trozo(k, y).then((b) => b, () => null).then((b) => { if (vivo) setR((a) => ({ clave: anios, t: new Map(a.t).set(`${k} ${y}`, b) })); });
        }
        return () => { vivo = false; };
    }, [i, anios]);
    return useMemo(() => {
        const s: Partial<Record<Indicador, Diaria | null>> = {};
        if (!i || !anios) return s;
        const hasta = aDia(i.hasta)!, fila = new Map(i.comunas.map((c, n) => [c, n]));
        for (const k of Object.keys(i.indicadores) as Indicador[]) {
            const x = i.indicadores[k]!, desde = aDia(x.desde)!, l = anios.split(" ").map(Number).filter((y) => y >= anio(desde) && y <= anio(hasta)), t = new Map(l.map((y) => [y, r.t.get(`${k} ${y}`)]));
            if ([...t.values()].includes(undefined)) continue;
            if ([...t.values()].includes(null)) { s[k] = null; continue; }
            s[k] = { id: k, modo: x.modo, umbral: x.umbral, fuente: x.fuente, desde, hasta, comunas: i.comunas, valor: (c, d) => {
                if (d < desde || d > hasta) return null;
                const y = anio(d), b = t.get(y), n = fila.get(c);
                if (!b || n === undefined) return null;
                const v = b[n * (enero(y + 1) - enero(y)) + d - enero(y)]!;
                return v === SIN ? null : v * x.escala;
            } };
        }
        return s;
    }, [i, anios, r]);
}
