import { modesto, puede, vestido } from "@/modules/esquina/equipo";
import { MOVIMIENTO, sinMovimiento } from "@/lib/movimiento";
import type { AlBarrio, DelBarrio } from "./protocolo";

/**
 * El Worker de las maquetas es uno solo para toda la visita: pasar de una página a otra no vuelve a armar lo ya armado.
 * Se crea con la primera maqueta que se acerca a la pantalla.
 */
type Oyente = (m: DelBarrio) => void;
let obrero: Worker | null = null, caido = false, siguiente = 1;
const oyentes = new Map<number, Oyente>();

const noche = () => vestido().tema === "oscuro";
const anima = () => !sinMovimiento() && !document.hidden;

/** ¿Este equipo muestra las maquetas en vivo, o se queda con la lámina? */
export const maquetasVivas = () => !caido && puede() && typeof ImageBitmapRenderingContext !== "undefined";

function arrancar(): Worker | null {
    if (obrero || caido) return obrero;
    try { obrero = new Worker(new URL("./barrio.worker.ts", import.meta.url), { type: "module" }); } catch { caido = true; return null; }
    const caer = () => { caido = true; obrero?.terminate(); obrero = null; for (const f of [...oyentes.values()]) f({ t: "falla", motivo: "worker" }); oyentes.clear(); };
    obrero.onerror = caer;
    obrero.onmessage = ({ data: m }: MessageEvent<DelBarrio>) => { if (m.t === "falla") caer(); else oyentes.get(m.id)?.(m); };
    decir({ t: "iniciar", modesto: modesto(), noche: noche(), temporada: vestido().temporada, anima: anima() });
    const alAnima = () => decir({ t: "anima", si: anima() });
    addEventListener(MOVIMIENTO, alAnima); document.addEventListener("visibilitychange", alAnima);
    matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", alAnima);
    // Cambiar el tema hace anochecer o amanecer el barrio; la temporada cambia los adornos.
    new MutationObserver(() => decir({ t: "aspecto", noche: noche(), temporada: vestido().temporada })).observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema", "data-temporada"] });
    return obrero;
}
export function decir(m: AlBarrio, transferir: Transferable[] = []) { obrero?.postMessage(m, transferir); }

/** Registra un lugar de la página. Devuelve su número, o null si no se puede. */
export function abrirLugar(f: Oyente): number | null {
    if (!arrancar()) return null;
    const id = siguiente++; oyentes.set(id, f); return id;
}
export function cerrarLugar(id: number) { oyentes.delete(id); decir({ t: "desmonta", id }); }
