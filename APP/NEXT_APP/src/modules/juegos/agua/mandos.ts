import { ALCANCE, type Entrada } from "./motor";

/**
 * Teclado, mouse, dedos y mando. Con el mouse se apunta donde está el cursor; con el teclado solo o con un toque, el juego apunta
 * al rival más cercano. Con los dedos, el izquierdo corre y el derecho apunta y riega.
 */
const TECLAS: Record<string, "izq" | "der" | "sube" | "baja" | "riega" | "lanza"> = { KeyA: "izq", ArrowLeft: "izq", KeyD: "der", ArrowRight: "der", KeyW: "sube", ArrowUp: "sube", KeyS: "baja", ArrowDown: "baja", Space: "riega", KeyE: "lanza", ShiftLeft: "lanza", ShiftRight: "lanza", Enter: "lanza" };
export const esTecla = (codigo: string) => codigo in TECLAS;
type Punto = { x: number; y: number };
export interface Leida { entrada: Entrada; /** Dónde cae la mira, para dibujarla. */ mira: Punto | null }

export class Mandos {
    private teclas = new Set<string>();
    /** Palancas en la pantalla, de −1 a 1. */
    corre: Punto = { x: 0, y: 0 }; apunta: Punto | null = null; /** El globo que se está apuntando con el dedo. */ globo: Punto | null = null;
    /** Un toque suelto: pasos que faltan regando solo, y el globo que hay que tirar. */
    pulso = 0; tira: { mira: Punto | null; pasos: number } | null = null;
    /** El cursor en el suelo del pasaje y lo que tiene apretado. */
    cursor: Punto | null = null; clic = false; derecho = false; private ocio = 999;
    apretar(codigo: string, si: boolean) { if (si) this.teclas.add(codigo); else this.teclas.delete(codigo); }
    mueveCursor(p: Punto) { this.cursor = p; this.ocio = 0; }
    soltarTodo() { this.teclas.clear(); this.corre = { x: 0, y: 0 }; this.apunta = this.globo = this.tira = null; this.pulso = 0; this.clic = this.derecho = false; }
    leer(yo: Punto, haciaMundo: (x: number, y: number) => [number, number]): Leida {
        let { x, y } = this.corre, riega = this.clic || this.pulso > 0, lanza = this.derecho, mira: [number, number] | null = null; this.ocio++; if (this.pulso > 0) this.pulso--;
        for (const t of this.teclas) { const q = TECLAS[t]; if (q === "izq") x--; else if (q === "der") x++; else if (q === "sube") y--; else if (q === "baja") y++; else if (q === "riega") riega = true; else lanza = true; }
        // El mouse apunta mientras se use; si alguien juega solo con el teclado, el cursor quieto no estorba.
        if (this.cursor && (this.clic || this.derecho || this.ocio < 240)) mira = [this.cursor.x - yo.x, this.cursor.y - yo.y];
        const aMundo = (p: Punto): [number, number] => { const [a, b] = haciaMundo(p.x, p.y); return [a * ALCANCE, b * ALCANCE]; };
        const g = typeof navigator !== "undefined" && typeof navigator.getGamepads === "function" ? [...navigator.getGamepads()].find((m) => m?.connected) : null;
        if (g) {
            const eje = (i: number) => g.axes[i] ?? 0, b = (i: number) => !!g.buttons[i]?.pressed; if (Math.hypot(eje(0), eje(1)) > 0.2) { x += eje(0); y += eje(1); } if (b(14)) x--; if (b(15)) x++; if (b(12)) y--; if (b(13)) y++;
            if (Math.hypot(eje(2), eje(3)) > 0.35) { mira = aMundo({ x: eje(2), y: eje(3) }); riega ||= !b(4) && !b(6); } riega ||= b(0) || b(7) || b(5); lanza ||= b(1) || b(2) || b(4) || b(6);
        }
        if (this.apunta) { mira = aMundo(this.apunta); riega = true; } if (this.globo) mira = aMundo(this.globo);
        if (this.tira) { mira = this.tira.mira && aMundo(this.tira.mira); lanza = true; if (--this.tira.pasos <= 0) this.tira = null; }
        const l = Math.hypot(x, y), [cx, cy] = haciaMundo(l > 1 ? x / l : x, l > 1 ? y / l : y); let mx = 0, my = 0;
        if (mira) { const d = Math.hypot(mira[0], mira[1]), k = Math.min(1, ALCANCE / (d || 1)); mx = Math.round((mira[0] * k * 100) / ALCANCE); my = Math.round((mira[1] * k * 100) / ALCANCE); if (d > 1e-3 && Math.hypot(mx, my) < 7) { mx = Math.round((mira[0] / d) * 9); my = Math.round((mira[1] / d) * 9); } }
        const seVe = !!this.globo || !!this.apunta || (!!this.cursor && this.ocio < 240);
        return { entrada: { x: Math.round(cx * 100), y: Math.round(cy * 100), mx, my, riega, lanza }, mira: seVe && (mx || my) ? { x: yo.x + (mx * ALCANCE) / 100, y: yo.y + (my * ALCANCE) / 100 } : null };
    }
}
