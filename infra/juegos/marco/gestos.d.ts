export type Gesto =
    | { tipo: "clic" | "clic-derecho"; x: number; y: number }
    | { tipo: "arrastre"; x: number; y: number; dx: number; dy: number; fase: "inicio" | "medio" | "fin" }
    | { tipo: "rueda"; x: number; y: number; delta: number };
export function traducirGestos(el: EventTarget, emitir: (g: Gesto) => void): () => void;
