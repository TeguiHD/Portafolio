/** La foto de una hora. Lo que no contesta queda fuera de la foto: mañana esa cifra irá sin flecha, no comparada con un cero. */
import type { Cortes } from "../cortes/tipos-mundo";
import { alDia as aireAlDia, pedirAire } from "../servidor/aire";
import { alDia as medidoAlDia, pedirMedido } from "../servidor/medido";
import { alDia as riosAlDia, pedirRios } from "../servidor/rios";
import type { Pedir } from "../servidor/red";
import type { Minuto } from "../tipos";
import { ESTACIONES_MUNDO } from "./estaciones";
import type { Foto } from "./memoria";

/** Un archivo de cortes de hace más de dos horas ya no cuenta lo de ahora. */
const CORTES_VIEJOS = 120;

/** Caminos cerrados en cada país que los publica: cero es que contestó y no había. */
export function cerradosPorPais(x: Pick<Cortes, "paises" | "lista">): Record<string, number> {
    const n = Object.fromEntries(x.paises.map((k) => [k.toUpperCase(), 0]));
    for (const c of x.lista) if (c.e === "cerrado") { const k = c.pais.toUpperCase(); n[k] = (n[k] ?? 0) + 1; }
    return n;
}

export async function toma(p: Pedir, ahora: Minuto, cortes: () => Promise<Cortes>): Promise<{ foto: Foto; fallas: string[] }> {
    const [medido, aire, rios, vias] = await Promise.allSettled([pedirMedido(p, new Set(ESTACIONES_MUNDO.map((e) => e[0])))(), pedirAire(p)(), pedirRios(p)(), cortes()]);
    const fallas = [medido, aire, rios, vias].flatMap((r) => (r.status === "rejected" ? [r.reason instanceof Error ? r.reason.message : "falla"] : []));
    const foto: Foto = { t: ahora, medido: {} };
    if (medido.status === "fulfilled") foto.medido = Object.fromEntries(medidoAlDia(medido.value, ahora).filter((x) => x.c !== null || x.v !== null).map((x) => [x.k, [x.c, x.v]]));
    if (aire.status === "fulfilled") foto.aire = Object.fromEntries(aireAlDia(aire.value, ahora).flatMap((e) => { const m = e.m.find((x) => x.q === "mp25" && !x.atrasado); return m ? [[e.k, m.x]] : []; }));
    if (rios.status === "fulfilled") foto.rios = riosAlDia(rios.value, ahora).length;
    if (vias.status === "fulfilled" && vias.value.hasta !== null && ahora - vias.value.hasta <= CORTES_VIEJOS) {
        // Si una fuente está caída, no se sabe de cuál país falta: esa hora no se guarda.
        if (!vias.value.caidas.length) foto.cortes = cerradosPorPais(vias.value);
    }
    return { foto, fallas };
}
