"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { abreGz } from "@/lib/abrir-gz";
import type { Celdas, Sueltos } from "../../planeta/cuadros";
import { archivoCapa, formaDe, MALLAS, type DeTiempo } from "../../planeta/tiempo-capas";
import type { PaisAhora, Planeta, TiempoPlaneta } from "../../planeta/tipos";
import { MALLA_AURORA, type Aurora } from "../../planeta/solar";
import type { Lecturas } from "../../ambiente/resumen";
import type { Que } from "../../ambiente/tipos";
import { abreCampo, type Campo } from "../malla";

/** Escritas enteras: así se encuentran buscando, y la prueba de seguridad ve que ninguna sobra. */
const RUTA = "/api/mapa/planeta", RUTA_TIEMPO = "/api/mapa/planeta/tiempo", RUTA_CAPAS = "/api/mapa/planeta/tiempo/", RUTA_FOCOS = "/api/mapa/planeta/focos/", RUTA_PAIS = "/api/mapa/pais/", RUTA_AMBIENTE = "/api/mapa/ambiente/", RUTA_AURORA = "/api/mapa/planeta/aurora";
const CADA = 5 * 60_000;
/** Si falta algo se vuelve a pedir solo, cada vez más espaciado. */
const OTRA_VEZ = [15_000, 60_000];

/** Se pide solo mientras `mira`: quien ve Chile no baja nada de esto. Undefined mientras llega; null si no contestó nunca. `completo` dice si vino todo. */
function usePide<T>(ruta: string, mira: boolean, completo: (x: T) => boolean): T | null | undefined {
    const [d, setD] = useState<T | null>(), esta = useRef(completo);
    useEffect(() => {
        if (!mira) return;
        const fin = new AbortController();
        let toca = 0, fallas = 0, pidiendo = false;
        const luego = (bien: boolean) => { toca = Date.now() + (bien ? CADA : (OTRA_VEZ[fallas++] ?? CADA)); if (bien) fallas = 0; };
        const trae = () => {
            if (document.hidden || pidiendo || Date.now() < toca) return;
            pidiendo = true;
            fetch(ruta, { signal: fin.signal }).then(async (r) => {
                if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
                const p = (await r.json()) as T;
                setD(p);
                luego(esta.current(p));
            }).catch(() => {
                if (fin.signal.aborted) return;
                // Lo que ya se había recibido se queda, con su hora.
                setD((a) => a ?? null);
                luego(false);
            }).finally(() => { pidiendo = false; });
        };
        trae();
        const reloj = setInterval(trae, 5_000);
        document.addEventListener("visibilitychange", trae);
        return () => { fin.abort(); clearInterval(reloj); document.removeEventListener("visibilitychange", trae); };
    }, [ruta, mira]);
    return d;
}
/** Lo que pasa en el mundo. Los focos los escribe un paso aparte: si faltan, insistir no los trae. */
export const usePlaneta = (mira: boolean) => usePide<Planeta>(RUTA, mira, (p) => [p.graves, p.sismos, p.tsunami].every((x) => x.estado !== "sin-dato"));
/** Lo mismo, de un solo país. Mientras llega el que se acaba de elegir no se muestra el anterior. */
export function usePais(iso: string | null): PaisAhora | null | undefined {
    const p = usePide<PaisAhora>(`${RUTA_PAIS}${iso ?? ""}`, iso !== null, (x) => [x.fuego, x.sismos, x.graves].every((y) => y.estado !== "sin-dato"));
    return p && p.iso !== iso ? undefined : p;
}
/** Cada estación de aire o radiación, o cada desagüe que vierte: solo al abrir su línea. */
export function useLecturas(que: Que | null): Lecturas | null | undefined {
    const l = usePide<Lecturas>(`${RUTA_AMBIENTE}${que ?? ""}`, que !== null, () => true);
    return l && l.que !== que ? undefined : l;
}
/** El pronóstico del mundo: qué horas hay y dónde están los extremos. */
export const useTiempoMundo = (mira: boolean) => usePide<TiempoPlaneta>(RUTA_TIEMPO, mira, () => true);

/** La probabilidad de aurora, solo con su línea abierta. `campo`: undefined mientras llega y null si no hay. */
export function useAurora(mira: boolean): { campo: Campo | null | undefined; para: number | null } {
    const a = usePide<Aurora>(RUTA_AURORA, mira, (x) => x.valores !== null), valores = a?.valores;
    const campo = useMemo((): Campo | null => (valores ? { malla: MALLA_AURORA, escala: 1, canales: 1, valores: Int8Array.from(atob(valores), (c) => c.charCodeAt(0)) } : null), [valores]);
    return { campo: a === undefined ? undefined : campo, para: a?.para ?? null };
}

const guardados = new Map<string, Promise<Campo>>();
/** Una capa a una hora. Se guarda: mover la hora de ida y vuelta no la vuelve a pedir. */
export function campoMundo(v: string, k: DeTiempo, h: number): Promise<Campo> {
    const ruta = `${RUTA_CAPAS}${v}/${archivoCapa(k, h)}`, ya = guardados.get(ruta);
    if (ya) return ya;
    const p = fetch(ruta).then(async (r) => { if (!r.ok) throw new Error(`${k}: ${r.status}`); return abreCampo(MALLAS[k], formaDe(k), (await abreGz(r)).buffer); });
    guardados.set(ruta, p);
    p.catch(() => guardados.delete(ruta));
    if (guardados.size > 40) guardados.delete(guardados.keys().next().value!);
    return p;
}
/** Null si falló, y se vuelve a pedir solo. Mientras llega otra hora sigue la anterior; la de otra capa no. */
export function useCampoMundo(v: string | null, k: DeTiempo | null, h: number): Campo | null | undefined {
    const [r, setR] = useState<{ k: DeTiempo; c: Campo | null }>();
    useEffect(() => {
        if (!v || !k) return;
        let vivo = true, reloj: ReturnType<typeof setTimeout> | undefined;
        const trae = (n: number) => { campoMundo(v, k, h).then((c) => { if (vivo) setR({ k, c }); }, () => { if (!vivo) return; setR({ k, c: null }); reloj = setTimeout(() => trae(n + 1), OTRA_VEZ[n] ?? CADA); }); };
        trae(0);
        return () => { vivo = false; clearTimeout(reloj); };
    }, [v, k, h]);
    return r && r.k === k ? r.c : undefined;
}

export async function traeCuadro(v: string, cuadro: string, signal: AbortSignal): Promise<Celdas | Sueltos> {
    const r = await fetch(`${RUTA_FOCOS}${v}/${cuadro}.gz`, { signal });
    if (!r.ok) throw new Error(`focos: ${r.status}`);
    return JSON.parse(new TextDecoder().decode(await abreGz(r))) as Celdas | Sueltos;
}
