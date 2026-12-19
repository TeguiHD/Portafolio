/**
 * Pausar el movimiento del sitio (WCAG 2.2.2, «Pausar, detener, ocultar»): independiente de «Adornos», lo pide el
 * visitante desde el pie y se recuerda en `localStorage`. El script inicial (TemaInicial) marca `html[data-pausa]` antes
 * de pintar; aquí se lee, se cambia y se avisa con el evento MOVIMIENTO.
 *
 * Qué se pausa: las animaciones CSS que no terminan nunca (luces, latidos, flotes) y lo que se mueve con JavaScript
 * (motor de partículas, rotación del héroe, giro de las herramientas, tambor del blog), que consulta `sinMovimiento()`.
 * Las entradas (finitas) no se tocan: pausadas dejarían texto a medio aparecer.
 */

export const MOVIMIENTO = "movimiento";
const CLAVE = "movimiento-pausado";

/** El visitante pausó el movimiento desde el pie. */
export function pausado(): boolean {
    return typeof document !== "undefined" && document.documentElement.dataset.pausa === "1";
}

/** Nada debe moverse solo: el visitante pidió menos movimiento en su equipo o lo pausó en el sitio. */
export function sinMovimiento(): boolean {
    return pausado() || (typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
}

/** Pausa o reanuda, lo recuerda y avisa. */
export function pausarMovimiento(v: boolean): void {
    const raiz = document.documentElement;
    try {
        if (v) localStorage.setItem(CLAVE, "1"); else localStorage.removeItem(CLAVE);
    } catch { /* sin almacenamiento: vale para esta página */ }
    if (v) raiz.dataset.pausa = "1"; else delete raiz.dataset.pausa;
    aplicarAnimaciones();
    dispatchEvent(new Event(MOVIMIENTO));
}

const infinita = (a: Animation) => a.effect?.getTiming().iterations === Infinity;

/** Pausa (o reanuda) las animaciones CSS infinitas que ya corren. */
function aplicarAnimaciones(): void {
    if (typeof document.getAnimations !== "function") return;
    const p = pausado();
    for (const a of document.getAnimations()) {
        if (!infinita(a)) continue;
        if (p && a.playState === "running") a.pause();
        else if (!p && a.playState === "paused") a.play();
    }
}

/**
 * Pausa las animaciones infinitas que ya corren si el visitante dejó el movimiento pausado. Las que empiezan después las
 * detiene el script inicial (CODIGO_PAUSA), que escucha `animationstart` desde antes de que se pinte nada: así no se
 * mueven ni el segundo que tarda la página en hidratarse.
 */
export function vigilarAnimaciones(): void {
    if (typeof document !== "undefined") aplicarAnimaciones();
}

/**
 * El fragmento del script inicial: pone `data-pausa` antes del primer pintado si el visitante lo dejó pausado, y desde ese
 * momento toda animación infinita que empiece con la pausa puesta nace pausada (también las de ::before y ::after, que
 * `getAnimations({ subtree: true })` incluye).
 */
export const CODIGO_PAUSA = `try{if(localStorage.getItem("${CLAVE}")==="1")document.documentElement.dataset.pausa="1"}catch(e){}`
    + `document.addEventListener("animationstart",function(e){if(document.documentElement.dataset.pausa!=="1")return;var t=e.target;if(!t||!t.getAnimations)return;t.getAnimations({subtree:true}).forEach(function(a){var g=a.effect&&a.effect.getTiming();if(g&&g.iterations===Infinity&&a.playState==="running")a.pause()})},true);`;
