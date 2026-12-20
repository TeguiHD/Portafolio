/// <reference lib="webworker" />
/**
 * Dibuja la maqueta de la portada (src/modules/esquina) con la mirada que pide el juego. Quieta no dibuja nada. Cada vez que
 * termina un cuadro dice con qué mirada lo hizo, para que los volantines y la chispa, que van encima en SVG, calcen justo.
 * Al ganar, el barrio se despierta: se enciende la florería y parte el colectivo.
 */
import { crearEsquina, type Esquina } from "@/modules/esquina/escena.js";
import { CENTRO, MARCO, REPOSO, type Vista } from "./motor";

export type AlDibujante =
    | { t: "iniciar"; lienzo: OffscreenCanvas; ancho: number; alto: number; dpr: number; modesto: boolean; tema: "oscuro" | "claro" }
    | { t: "mirada"; vista: Vista }
    | { t: "medida"; ancho: number; alto: number; dpr: number }
    | { t: "tema"; tema: "oscuro" | "claro" }
    /** vivo: si además de encenderse puede moverse. */
    | { t: "encender"; si: boolean; vivo: boolean };
export type DelDibujante = { t: "lista" } | { t: "vista"; vista: Vista } | { t: "falla" };

const yo = self as unknown as DedicatedWorkerGlobalScope;
let escena: Esquina | null = null, vista: Vista = REPOSO, pedido = 0, reloj = 0, vivo = false, pendiente = false;
const decir = (m: DelDibujante) => yo.postMessage(m);
const fallar = () => { clearTimeout(reloj); if (pedido) yo.cancelAnimationFrame(pedido); escena?.destruir(); escena = null; decir({ t: "falla" }); };

function cuadro() {
    pedido = reloj = 0;
    if (!escena) return;
    if (pendiente) { pendiente = false; escena.encuadrar(vista.giro, vista.alto, CENTRO, MARCO.ancho); }
    if (vivo) {
        const espera = escena.cuadro(performance.now());
        if (espera === 16) pedido = yo.requestAnimationFrame(cuadro); else if (espera) reloj = self.setTimeout(cuadro, espera);
    }
    decir({ t: "vista", vista });
}
function pedir() { if (pedido) return; clearTimeout(reloj); reloj = 0; pedido = yo.requestAnimationFrame(cuadro); }

yo.addEventListener("message", (e: MessageEvent<AlDibujante>) => {
    const m = e.data;
    try {
        if (m.t === "iniciar") {
            escena = crearEsquina(m.lienzo, { ancho: m.ancho, alto: m.alto, dpr: m.dpr, noche: true, tema: m.tema, temporada: null, modesto: m.modesto, alPerder: fallar });
            escena.animar(false);
            escena.encuadrar(vista.giro, vista.alto, CENTRO, MARCO.ancho);
            decir({ t: "lista" });
            decir({ t: "vista", vista });
            return;
        }
        if (m.t === "mirada") { vista = m.vista; pendiente = true; pedir(); return; }
        if (!escena) return;
        if (m.t === "medida") { escena.dimensionar(m.ancho, m.alto, m.dpr); pendiente = true; pedir(); }
        else if (m.t === "tema") escena.cambiar({ tema: m.tema });
        else { vivo = m.si && m.vivo; escena.animar(vivo); escena.seleccionar(m.si ? 0 : -1); pendiente = true; pedir(); }
    } catch { fallar(); }
});
