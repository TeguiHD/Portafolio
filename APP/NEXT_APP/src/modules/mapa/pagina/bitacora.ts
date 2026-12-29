"use client";

import { useEffect, useMemo, useState } from "react";
import { abrirGz } from "@/lib/abrir-gz";
import { abrir, lector, type Clave, type Ficha, type Indice, type Tabla } from "../bitacora/lector";
import { INDICADORES, type Indicador } from "./filas";
import { otraEstacion } from "../bitacora/estaciones";
import type { Diaria } from "./pasado";
import { aDia, faltan, resume, type Periodo } from "./periodos";

/** Qué indicador de la bitácora va en cada fila. Los ríos en alerta no tienen un pasado que se pueda bajar. */
const CLAVE: Partial<Record<Indicador, Clave>> = { fuego: "focos", viento: "viento", temperatura: "maxima", lluvia: "lluvia", aire: "mp25", luz: "sinluz", sismos: "sismos" };
const RAIZ = "/api/mapa/bitacora/";
export const fichaDe = (i: Indice, k: Indicador): Ficha | undefined => { const c = CLAVE[k]; return c && i.indicadores[c]; };
export const conPasado = (i: Indice): Indicador[] => INDICADORES.filter((k) => fichaDe(i, k)?.trozos.length);

/** El primer día que se puede elegir y el último que ya tienen todos: así «7 días» no deja filas vacías porque una fuente llega un día después. Una detenida hace más de una semana no frena a las demás. */
export function limitesDe(i: Indice): { desde: number; hasta: number } {
    const f = conPasado(i).map((k) => fichaDe(i, k)!), hastas = f.map((x) => aDia(x.hasta)!), ultimo = Math.max(...hastas);
    return { desde: Math.min(...f.map((x) => aDia(x.primero)!)), hasta: Math.min(...hastas.filter((h) => ultimo - h <= 7)) };
}

/** Undefined mientras llega; null si no hay bitácora: entonces no se ofrecen fechas. */
export function useIndice(): Indice | null | undefined {
    const [i, setI] = useState<Indice | null>();
    useEffect(() => {
        const fin = new AbortController();
        fetch(`${RAIZ}indice.json`, { signal: fin.signal }).then(async (r) => (r.ok ? ((await r.json()) as Indice | null) : null)).then((x) => setI(x?.v === 1 && conPasado(x).length ? x : null), () => { if (!fin.signal.aborted) setI(null); });
        return () => fin.abort();
    }, []);
    return i;
}

const guardados = new Map<string, Promise<Tabla>>();
function trozo(nombre: string): Promise<Tabla> {
    const ya = guardados.get(nombre);
    if (ya) return ya;
    const p = abrirGz(RAIZ + nombre).then(abrir);
    guardados.set(nombre, p); p.catch(() => guardados.delete(nombre));
    return p;
}
/** Los archivos que tocan los períodos, con su versión en el nombre. */
export const archivosDe = (f: Ficha, periodos: readonly Periodo[]) => f.trozos.filter((t) => { const de = aDia(t.primero)!; return periodos.some((p) => p.de < de + t.dias && p.a >= de); }).map((t) => `${t.archivo}?v=${t.v}`);

/** Una ficha con sus tablas ya bajadas. Cada resumen se calcula una vez: la fila, la tira, el mapa y la lista usan el mismo. */
export function armaDiaria(id: Indicador, f: Ficha, tablas: readonly Tabla[], comunas: readonly number[]): Diaria {
    const valor = lector(tablas), hechos = new Map<string, Map<number, number | null>>();
    return {
        id, umbral: f.umbral, fuente: { n: f.fuente, url: f.enlace }, desde: aDia(f.primero)!, hasta: aDia(f.hasta)!, provisorio: aDia(f.provisorio)!, estimadas: new Set(f.estimadas), sinCobertura: new Set(f.sinCobertura), dia: f.dia, comunas,
        en: (c, p) => { const k = `${p.de} ${p.a}`; let m = hechos.get(k); if (!m) hechos.set(k, (m = new Map())); let v = m.get(c); if (v === undefined) m.set(c, (v = resume(valor, c, p, f.resumen))); return v; },
        otra: (c, a, b) => otraEstacion(CLAVE[id], c, a, b),
        faltan: (c, p) => (f.resumen === "promedio" ? 0 : faltan(valor, c, p)),
    };
}

/** Los indicadores, con los archivos que tocan los períodos pedidos. Undefined mientras llegan; null si uno no bajó. */
export function useDiarias(i: Indice | null | undefined, periodos: readonly Periodo[]): Partial<Record<Indicador, Diaria | null>> {
    const [t, setT] = useState<ReadonlyMap<string, Tabla | null>>(new Map());
    const pide = useMemo(() => (i && periodos.length ? conPasado(i).map((k) => ({ k, f: fichaDe(i, k)!, l: archivosDe(fichaDe(i, k)!, periodos) })) : []), [i, periodos]);
    useEffect(() => {
        let vivo = true;
        for (const n of new Set(pide.flatMap((x) => x.l))) trozo(n).then((b) => b, () => null).then((b) => { if (vivo) setT((a) => (a.get(n) === b ? a : new Map(a).set(n, b))); });
        return () => { vivo = false; };
    }, [pide]);
    return useMemo(() => {
        const s: Partial<Record<Indicador, Diaria | null>> = {}, comunas = i?.comunas.map((c) => c.codigo) ?? [];
        for (const { k, f, l } of pide) { const x = l.map((n) => t.get(n)); if (!x.includes(undefined)) s[k] = x.includes(null) ? null : armaDiaria(k, f, x as Tabla[], comunas); }
        return s;
    }, [i, pide, t]);
}
