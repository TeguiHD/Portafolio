import type { Entrada } from "./motor";

/**
 * Teclado, mouse, dedos y mandos, para una o dos personas en el mismo equipo. Todos terminan en lo mismo: a qué altura van las
 * barras (−100 a 100, hacia arriba de la mesa) y si se mantiene el golpe. Con el mouse la altura es la del cursor; con el dedo,
 * lo que se arrastra; con las teclas y el mando, una velocidad que toma vuelo.
 */
export type Asiento = 0 | 1;
type Que = "sube" | "baja" | "patea";
/** A solas valen las dos mitades del teclado. Con el teléfono parado las barras van de lado: ahí izquierda y derecha. */
const TECLAS: Record<string, [Asiento, Que]> = { KeyW: [0, "sube"], KeyS: [0, "baja"], Space: [0, "patea"], KeyD: [0, "patea"], ArrowUp: [1, "sube"], ArrowDown: [1, "baja"], Enter: [1, "patea"], NumpadEnter: [1, "patea"], ArrowLeft: [1, "patea"] };
const DE_LADO: Record<string, [Asiento, Que]> = { ...TECLAS, KeyA: [0, "baja"], KeyD: [0, "sube"], ArrowLeft: [1, "baja"], ArrowRight: [1, "sube"] };
export const esTecla = (codigo: string, alta: boolean) => codigo in (alta ? DE_LADO : TECLAS);

const TOPE = 7, tope = (v: number) => Math.max(-100, Math.min(100, v));
export class Mandos {
    private teclas = new Set<string>(); private vel: [number, number] = [0, 0];
    altura: [number, number] = [0, 0];
    /** Mantiene el golpe con el dedo o el botón del mouse; `pulso` lo mantiene solo unos pasos y lo suelta. */
    patea: [boolean, boolean] = [false, false]; pulso: [number, number] = [0, 0];
    /** El teléfono está parado: las barras van de lado. */
    alta = false;
    apretar(codigo: string, si: boolean) { if (si) this.teclas.add(codigo); else this.teclas.delete(codigo); }
    soltarTodo() { this.teclas.clear(); this.vel = [0, 0]; this.patea = [false, false]; this.pulso = [0, 0]; }
    poner(asiento: Asiento, altura: number) { this.altura[asiento] = tope(altura); this.vel[asiento] = 0; }

    leer(asiento: Asiento, dosPersonas: boolean): Entrada {
        let va = 0, patea = this.patea[asiento];
        for (const t of this.teclas) { const x = (this.alta ? DE_LADO : TECLAS)[t]; if (!x || (dosPersonas && x[0] !== asiento)) continue; if (x[1] === "patea") patea = true; else va += x[1] === "sube" ? 1 : -1; }
        const mandos = typeof navigator !== "undefined" && typeof navigator.getGamepads === "function" ? [...navigator.getGamepads()].filter((g): g is Gamepad => !!g?.connected) : [];
        // Con dos personas y un solo mando, lo usa la segunda; la primera se queda con el teclado.
        const g = dosPersonas ? (mandos.length > 1 ? mandos[asiento] : asiento === 1 ? mandos[0] : undefined) : mandos[0];
        if (g) { const e = g.axes[1] ?? 0, b = (i: number) => !!g.buttons[i]?.pressed; if (Math.abs(e) > 0.18) va -= e; if (b(12)) va++; if (b(13)) va--; patea ||= b(0) || b(7) || b(5); }
        va = Math.max(-1, Math.min(1, va));
        this.vel[asiento] = va ? Math.max(-TOPE, Math.min(TOPE, (this.vel[asiento] * va < 0 ? 0 : this.vel[asiento]) + va * 0.7)) : 0;
        if (va) this.altura[asiento] = tope(this.altura[asiento] + this.vel[asiento]);
        if (this.pulso[asiento] > 0) { this.pulso[asiento]--; patea = true; }
        return { y: Math.round(this.altura[asiento]), patea };
    }
}
