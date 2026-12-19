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

/**
 * Lo que nunca se pausa: indicadores de carga (un spinner detenido parece una herramienta colgada).
 */
const SIGUE = ".animate-spin,[role=progressbar],[aria-busy=true] *";

/*
 * Cómo se pausa: las animaciones CSS, con el atributo `data-quieta` en su elemento (estilos-base.css pone
 * `animation-play-state: paused` en él y en sus ::before/::after). Al reanudar se quita el atributo y el CSS vuelve a
 * mandar: con pause()/play() la animación quedaba fuera del CSS para siempre (el horizonte fuera de pantalla seguía
 * corriendo). Las creadas con element.animate() se pausan con pause() y se recuerdan en `window.__quietas`. El script
 * inicial (CODIGO_PAUSA) hace lo mismo con las que empiezan antes de que cargue este módulo.
 */
type ConQuietas = Window & { __quietas?: Animation[] };
const quietas = () => ((window as ConQuietas).__quietas ??= []);

function quietar(a: Animation): void {
    const g = a.effect?.getTiming(), t = (a.effect as KeyframeEffect | null)?.target;
    if (!g || g.iterations !== Infinity || a.playState !== "running" || !t || t.closest(SIGUE)) return;
    if ("animationName" in a) t.setAttribute("data-quieta", "");
    else { a.pause(); quietas().push(a); }
}

/** Pausa las animaciones infinitas que corren, o reanuda solo las que pausó esto. */
function aplicarAnimaciones(): void {
    if (typeof document.getAnimations !== "function") return;
    if (pausado()) { for (const a of document.getAnimations()) quietar(a); return; }
    for (const e of document.querySelectorAll("[data-quieta]")) e.removeAttribute("data-quieta");
    for (const a of quietas().splice(0)) a.play();
}

/**
 * Al montar el pie: si el visitante dejó el movimiento pausado, pausa lo que ya corre. Las que empiezan después las
 * detiene el script inicial (CODIGO_PAUSA), que escucha `animationstart` desde antes de que se pinte nada.
 */
export function vigilarAnimaciones(): void {
    if (typeof document !== "undefined" && pausado()) aplicarAnimaciones();
}

/**
 * El fragmento del script inicial: pone `data-pausa` antes del primer pintado si el visitante lo dejó pausado, y desde ese
 * momento toda animación infinita que empiece con la pausa puesta nace pausada (también las de ::before y ::after, que
 * `getAnimations({ subtree: true })` incluye). Misma regla que `quietar`.
 */
export const CODIGO_PAUSA = `try{if(localStorage.getItem("${CLAVE}")==="1")document.documentElement.dataset.pausa="1"}catch(e){}`
    + `(function(){var R=document.documentElement,S=${JSON.stringify(SIGUE)};`
    + `function q(a){var g=a.effect&&a.effect.getTiming(),t=a.effect&&a.effect.target;if(!g||g.iterations!==Infinity||a.playState!=="running"||!t||t.closest(S))return;`
    + `if("animationName" in a)t.setAttribute("data-quieta","");else{a.pause();(window.__quietas=window.__quietas||[]).push(a)}}`
    + `document.addEventListener("animationstart",function(e){if(R.dataset.pausa!=="1")return;var t=e.target;if(t&&t.getAnimations)t.getAnimations({subtree:true}).forEach(q)},true)})();`;
