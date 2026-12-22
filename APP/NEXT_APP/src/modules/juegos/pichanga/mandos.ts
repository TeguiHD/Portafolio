import type { Entrada } from "./motor";

/**
 * Teclado, mandos y dedos, para una o dos personas en el mismo equipo. Las direcciones se leen como se ven en la pantalla;
 * quien dibuja sabe pasarlas a la cancha (que puede estar parada o dada vuelta).
 */
export type Asiento = 0 | 1;
const A: Record<string, [Asiento, "x" | "y" | "patea" | "pica", number]> = {
    KeyA: [0, "x", -1], KeyD: [0, "x", 1], KeyW: [0, "y", -1], KeyS: [0, "y", 1], Space: [0, "patea", 1], KeyE: [0, "pica", 1],
    ArrowLeft: [1, "x", -1], ArrowRight: [1, "x", 1], ArrowUp: [1, "y", -1], ArrowDown: [1, "y", 1], Enter: [1, "patea", 1], NumpadEnter: [1, "patea", 1], Period: [1, "pica", 1], KeyM: [1, "pica", 1],
};
export const esTecla = (codigo: string) => codigo in A;

interface Dedo { x: number; y: number; patea: boolean; pica: boolean; pulso: number }
const suelto = (): Dedo => ({ x: 0, y: 0, patea: false, pica: false, pulso: 0 });

export class Mandos {
    private teclas = new Set<string>();
    dedos: [Dedo, Dedo] = [suelto(), suelto()];
    apretar(codigo: string, si: boolean) { if (si) this.teclas.add(codigo); else this.teclas.delete(codigo); }
    soltarTodo() { this.teclas.clear(); this.dedos = [suelto(), suelto()]; }

    /** La entrada de una persona. Si juega sola, valen las dos mitades del teclado y cualquier mando. */
    leer(asiento: Asiento, dosPersonas: boolean, haciaMundo: (x: number, y: number) => [number, number]): Entrada {
        let x = 0, y = 0, patea = false, pica = false;
        for (const t of this.teclas) { const [quien, que, v] = A[t]; if (dosPersonas && quien !== asiento) continue; if (que === "x") x += v; else if (que === "y") y += v; else if (que === "patea") patea = true; else pica = true; }
        const mandos = typeof navigator.getGamepads === "function" ? [...navigator.getGamepads()].filter((g): g is Gamepad => !!g?.connected) : [];
        // Con dos personas y un solo mando, lo usa la segunda; la primera se queda con el teclado.
        const g = dosPersonas ? (mandos.length > 1 ? mandos[asiento] : asiento === 1 ? mandos[0] : undefined) : mandos[0];
        if (g) {
            const [gx, gy] = [g.axes[0] ?? 0, g.axes[1] ?? 0]; if (Math.hypot(gx, gy) > 0.22) { x += gx; y += gy; }
            const b = (i: number) => !!g.buttons[i]?.pressed; if (b(14)) x--; if (b(15)) x++; if (b(12)) y--; if (b(13)) y++;
            patea ||= b(0) || b(7); pica ||= b(1) || b(2) || b(5);
        }
        const d = this.dedos[asiento];
        x += d.x; y += d.y; patea ||= d.patea || d.pulso > 0; pica ||= d.pica; if (d.pulso > 0) d.pulso--; if (d.pica) d.pica = false;
        const l = Math.hypot(x, y), [mx, my] = haciaMundo(l > 1 ? x / l : x, l > 1 ? y / l : y);
        return { x: Math.round(mx * 100), y: Math.round(my * 100), patea, pica };
    }
}
