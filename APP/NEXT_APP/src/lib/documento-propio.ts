/**
 * Las páginas que piden permisos del navegador (micrófono, cámara, ubicación, capturar la pantalla). La política la fija la
 * cabecera del documento y la navegación interna de Next conserva la del primero que se abrió: llegar desde otra página del
 * sitio las dejaba bloqueadas. Por eso siempre se abren con una carga completa. Los permisos se dan en src/proxy.ts.
 */
export const DOCUMENTO_PROPIO: ReadonlySet<string> = new Set([
    // No pide permisos: sus documentos usan letras y estilos de otros servidores, y eso solo lo abre su propia política.
    "/cotizacion",
    // No puede hablar con nadie más: un Word puede traer una imagen de internet que avise a otro que lo abrieron.
    "/herramientas/editar-word",
    // Lo mismo, con una excepción: a Wikimedia Commons le pregunta por la huella del archivo.
    "/herramientas/ubicar-foto",
    "/emergencia", "/emergencia/kit", "/manual", "/mapa", "/planeta", "/eclipse", "/escritorio", "/acceso", "/herramientas/qr", "/herramientas/grabar-pantalla", "/herramientas/ascii", "/ia/voz", "/ia/tararea", "/ia/lapiz", "/ia/titere", "/ia/cuenta", "/ia/angulo", "/ia/trino", "/ia/sin-manos", "/ia/oido", "/ia/limpia", "/ia/encuentra",
]);

/** Con una política más cerrada que el resto: también se sale con una carga completa, o la página siguiente la heredaría. */
export const POLITICA_CERRADA: ReadonlySet<string> = new Set(["/herramientas/editar-word", "/escritorio/app/editar-word", "/herramientas/ubicar-foto", "/escritorio/app/ubicar-foto"]);

/** Ir a una página del sitio desde el código: con carga completa si la necesita. */
export function irA(router: { push(url: string): void }, url: string) {
    if (DOCUMENTO_PROPIO.has(url.split(/[?#]/)[0]!) || POLITICA_CERRADA.has(location.pathname)) location.assign(url); else router.push(url);
}

/** Los enlaces a esas páginas los sigue el navegador y no Next. Devuelve cómo dejar de hacerlo. */
export function cuidarEnlaces(): () => void {
    const alClic = (e: MouseEvent) => {
        if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !(e.target instanceof Element)) return;
        const a = e.target.closest<HTMLAnchorElement>("a[href]"); if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
        // En la captura y sobre window: antes de que Next vea el clic.
        if (a.origin === location.origin && a.pathname !== location.pathname && (DOCUMENTO_PROPIO.has(a.pathname) || POLITICA_CERRADA.has(location.pathname))) e.stopImmediatePropagation();
    };
    addEventListener("click", alClic, true);
    return () => removeEventListener("click", alClic, true);
}
