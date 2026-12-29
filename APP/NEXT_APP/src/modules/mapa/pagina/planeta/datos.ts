"use client";

import { useEffect, useState } from "react";
import { abreGz } from "@/lib/abrir-gz";
import type { Celdas, Sueltos } from "../../planeta/cuadros";
import type { Planeta } from "../../planeta/tipos";

/** Escritas enteras: así se encuentran buscando, y la prueba de seguridad ve que ninguna sobra. */
const RUTA = "/api/mapa/planeta", RUTA_FOCOS = "/api/mapa/planeta/focos/";
const CADA = 5 * 60_000;
/** Si falta algo se vuelve a pedir solo, cada vez más espaciado. */
const OTRA_VEZ = [15_000, 60_000];

/** Lo que pasa en el mundo. Se pide solo mientras `mira`: quien ve Chile no baja nada de esto. Undefined mientras llega; null si no contestó nunca. */
export function usePlaneta(mira: boolean): Planeta | null | undefined {
    const [d, setD] = useState<Planeta | null>();
    useEffect(() => {
        if (!mira) return;
        const fin = new AbortController();
        let toca = 0, fallas = 0, pidiendo = false;
        const luego = (bien: boolean) => { toca = Date.now() + (bien ? CADA : (OTRA_VEZ[fallas++] ?? CADA)); if (bien) fallas = 0; };
        const trae = () => {
            if (document.hidden || pidiendo || Date.now() < toca) return;
            pidiendo = true;
            fetch(RUTA, { signal: fin.signal }).then(async (r) => {
                if (!r.ok) throw new Error(`${RUTA}: ${r.status}`);
                const p = (await r.json()) as Planeta;
                setD(p);
                // Los focos los escribe un paso aparte: si faltan, insistir no los trae.
                luego([p.graves, p.sismos, p.tsunami].every((x) => x.estado !== "sin-dato"));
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
    }, [mira]);
    return d;
}

export async function traeCuadro(v: string, cuadro: string, signal: AbortSignal): Promise<Celdas | Sueltos> {
    const r = await fetch(`${RUTA_FOCOS}${v}/${cuadro}.gz`, { signal });
    if (!r.ok) throw new Error(`focos: ${r.status}`);
    return JSON.parse(new TextDecoder().decode(await abreGz(r))) as Celdas | Sueltos;
}
