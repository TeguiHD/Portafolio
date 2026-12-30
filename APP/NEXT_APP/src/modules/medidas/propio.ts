/**
 * Las marcas que quedan en el navegador. Ninguna identifica: una dice «no me cuentes», otra «ya vine antes», y el hilo de la
 * visita es un número al azar que muere con la pestaña.
 */
const NO_CONTAR = "devnico:no-contar", VISTO = "devnico:visto", VISITA = "devnico:visita", PANEL = "devnico:panel";
/** Nombre del marco donde el panel abre una página para dibujar su mapa de calor: ahí no se cuenta nada. */
export const MARCO_MAPA = "mapa-calor";
/** Avisa a la página abierta que deje de contar. */
export const DEJA_DE_CONTAR = "devnico:deja-de-contar";

export const pideNoContar = (): boolean => { try { return localStorage.getItem(NO_CONTAR) === "1"; } catch { return false; } };
export const noContar = (si: boolean): boolean => { try { if (si) { localStorage.setItem(NO_CONTAR, "1"); dispatchEvent(new Event(DEJA_DE_CONTAR)); } else localStorage.removeItem(NO_CONTAR); return true; } catch { return false; } };
/** Quien abre el panel no es una visita: la primera vez queda marcado para no contar. Si después lo desmarca, se respeta. */
export const yaEsDelPanel = (): void => { try { if (!localStorage.getItem(PANEL)) { localStorage.setItem(PANEL, "1"); localStorage.setItem(NO_CONTAR, "1"); } } catch { /* sin almacenamiento */ } };
/** «No rastrear» o Global Privacy Control: solo queda la visita básica. */
export const pideReserva = (): boolean => navigator.doNotTrack === "1" || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

/** Nada que sumar al uso de las herramientas: un navegador automatizado (pruebas, robots), quien apretó «No contar mis visitas» o quien pide no ser rastreado. */
export const noSeMide = (): boolean => navigator.webdriver === true || pideNoContar() || pideReserva();

/** El hilo de esta pestaña, y si el navegador ya había entrado antes de ella. Sin almacenamiento, no hay hilo. */
export function visitaActual(): { id: string; vuelve: boolean } | null {
    try {
        const g = sessionStorage.getItem(VISITA);
        if (g) { const [id, v] = g.split("|"); if (id) return { id, vuelve: v === "1" }; }
        const vuelve = localStorage.getItem(VISTO) === "1", id = crypto.randomUUID();
        localStorage.setItem(VISTO, "1"); sessionStorage.setItem(VISITA, `${id}|${vuelve ? 1 : 0}`);
        return { id, vuelve };
    } catch { return null; }
}
