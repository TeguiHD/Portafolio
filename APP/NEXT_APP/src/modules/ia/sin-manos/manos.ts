/**
 * «Sin manos», la parte sin cámara: la cabeza mueve un puntero sobre el tablero y se elige quedándose quieto encima, abriendo
 * la boca o cerrando los ojos un momento. Los giros y gestos los mide MediaPipe (src/modules/ia/titere/cara.ts). Sin DOM.
 */

/** Cuánto hay que girar la cabeza (en radianes, a cada lado) para llegar al borde con sensibilidad 1: un cuarto de radián, unos 14°. */
const RANGO = 0.25;
const tope = (v: number) => Math.min(1, Math.max(0, v));

/** De los giros de la cabeza (abajo, hacia la derecha de la pantalla) a un punto del tablero, de 0 a 1. */
export function puntero(giro: readonly [number, number] | readonly number[], sensibilidad: number): [number, number] {
    return [tope(0.5 + (giro[1] * sensibilidad) / (2 * RANGO)), tope(0.5 + (giro[0] * sensibilidad) / (2 * RANGO))];
}

/** Elegir quedándose quieto: `ms` sobre la misma tecla la elige una vez; para repetirla hay que salir y volver. */
export class Permanencia {
    private actual: string | null = null;
    private desde = 0;
    private hecha = false;
    constructor(public ms: number) {}
    mirar(id: string | null, t: number): { avance: number; elegida: string | null } {
        if (id !== this.actual) { this.actual = id; this.desde = t; this.hecha = false; }
        if (id === null || this.hecha) return { avance: 0, elegida: null };
        const avance = Math.min(1, (t - this.desde) / this.ms);
        if (avance < 1) return { avance, elegida: null };
        this.hecha = true;
        return { avance: 1, elegida: id };
    }
}

/**
 * Los gestos que eligen: la boca abierta un cuarto de segundo, o los ojos cerrados medio segundo (un pestañeo dura 0,1 a 0,3 s
 * y no cuenta). Cada uno elige una vez y se vuelve a armar al soltarlo.
 */
export class Gesto {
    private bocaDesde: number | null = null;
    private bocaHecha = false;
    private ojosDesde: number | null = null;
    private ojosHecha = false;
    boca(abierta: number, t: number): boolean {
        if (abierta < 0.3) { this.bocaDesde = null; this.bocaHecha = false; return false; }
        if (abierta < 0.55 || this.bocaHecha) return false;
        this.bocaDesde ??= t;
        if (t - this.bocaDesde < 250) return false;
        this.bocaHecha = true;
        return true;
    }
    ojos(cerrados: number, t: number): boolean {
        if (cerrados < 0.6) { this.ojosDesde = null; this.ojosHecha = false; return false; }
        if (this.ojosHecha) return false;
        this.ojosDesde ??= t;
        if (t - this.ojosDesde < 500) return false;
        this.ojosHecha = true;
        return true;
    }
}

const plano = (s: string) => s.normalize("NFD").replace(/[\u0300-\u0302\u0304-\u036f]/g, "").normalize("NFC").toLowerCase();

/** Las primeras `n` palabras de la lista que empiezan con `inicio` (sin importar tildes; la ñ cuenta). */
export function sugerir(inicio: string, palabras: readonly string[], n: number): string[] {
    const p = plano(inicio), sale: string[] = [];
    for (const w of palabras) { if (plano(w).startsWith(p)) sale.push(w); if (sale.length === n) break; }
    return sale;
}

export type Accion = { tipo: "letra"; valor: string } | { tipo: "palabra"; valor: string } | { tipo: "frase"; valor: string } | { tipo: "espacio" } | { tipo: "borrar" };

/** El texto después de una tecla. La palabra sugerida reemplaza lo que va escrito de la última. */
export function escribir(texto: string, a: Accion): string {
    switch (a.tipo) {
        case "letra": return texto + a.valor;
        case "palabra": return texto.replace(/[^\s]*$/, "") + a.valor + " ";
        case "frase": return a.valor;
        case "espacio": return texto === "" || texto.endsWith(" ") ? texto : texto + " ";
        case "borrar": return texto.slice(0, -1);
    }
}
