/** Abre la ventana de anotar desde cualquier parte del panel; con un cliente, el apunte queda en su ficha. */
export interface PedidoAnotar { texto?: string; cliente?: { id: string; nombre: string } }
const ANOTAR = "panel:anotar", NUEVO = "panel:apunte-nuevo";
export const anotar = (p: PedidoAnotar = {}) => dispatchEvent(new CustomEvent(ANOTAR, { detail: p }));
export function alAnotar(f: (p: PedidoAnotar) => void) { const g = (e: Event) => f((e as CustomEvent<PedidoAnotar>).detail); addEventListener(ANOTAR, g); return () => removeEventListener(ANOTAR, g); }
export const avisarNuevo = () => dispatchEvent(new Event(NUEVO));
export function alHaberNuevo(f: () => void) { addEventListener(NUEVO, f); return () => removeEventListener(NUEVO, f); }
