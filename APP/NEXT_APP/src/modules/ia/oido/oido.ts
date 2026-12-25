/**
 * «Oído», la parte sin micrófono: el audio se lleva a 16 000 muestras por segundo, YAMNet (public/ia/oido.worker.js) da un
 * puntaje a cada uno de los 521 sonidos de AudioSet cada medio segundo, y aquí se decide cuándo eso es un aviso. Sin DOM.
 */
export const HZ = 16000;
/** Lo que escucha YAMNet de una vez: 0,975 s. */
export const MUESTRAS = 15600;

export interface Grupo { clave: string; nombre: string; /** Índices de AudioSet (clases.csv de YAMNet). */ clases: number[]; /** Si se vigila al empezar. */ base: boolean }
export const GRUPOS: Grupo[] = [
    { clave: "timbre", nombre: "Timbre", clases: [349, 350], base: true },
    { clave: "puerta", nombre: "Golpes en la puerta", clases: [353, 348], base: true },
    { clave: "bebe", nombre: "Llanto de bebé", clases: [20, 19], base: true },
    { clave: "alarma", nombre: "Alarma de humo o de incendio", clases: [393, 394, 382, 389], base: true },
    { clave: "sirena", nombre: "Sirena", clases: [390, 391, 317, 318, 319], base: true },
    { clave: "telefono", nombre: "Teléfono que suena", clases: [384, 385, 383], base: true },
    { clave: "perro", nombre: "Perro que ladra", clases: [69, 70], base: true },
    { clave: "grito", nombre: "Gritos", clases: [6, 9, 11], base: false },
    { clave: "vidrio", nombre: "Vidrio que se quiebra", clases: [437, 435], base: false },
    { clave: "bocina", nombre: "Bocina", clases: [302, 312], base: false },
    { clave: "pitido", nombre: "Pitido de un aparato", clases: [475, 362], base: false },
    { clave: "agua", nombre: "Llave de agua abierta", clases: [364], base: false },
    { clave: "voz", nombre: "Alguien habla", clases: [0], base: false },
];
/** Sobre esto avisa con un solo cuadro; entre DUDOSO y CLARO necesita dos seguidos. */
const CLARO = 0.5, DUDOSO = 0.25;
/** Un mismo aviso no se repite antes de esto (un timbre suena varias veces seguidas). */
export const PAUSA_MS = 8000;

/** Remuestrea a 16 000 Hz promediando las muestras de cada tramo (filtra lo agudo lo justo para no confundir). */
export function a16k(x: Float32Array, hz: number): Float32Array {
    const n = Math.floor((x.length * HZ) / hz), r = hz / HZ, y = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        const a = Math.floor(i * r), b = Math.max(a + 1, Math.floor((i + 1) * r));
        let s = 0; for (let k = a; k < b; k++) s += x[k] ?? 0;
        y[i] = s / (b - a);
    }
    return y;
}

export interface Aviso { clave: string; nombre: string; puntaje: number; t: number }

/** Lleva la cuenta entre cuadros: qué grupos venían altos y cuándo avisó cada uno por última vez. */
export class Vigia {
    private antes = new Map<string, number>();
    private ultimo = new Map<string, number>();
    constructor(public vigila: Set<string>) {}
    oir(p: Float32Array, t: number): Aviso[] {
        const sale: Aviso[] = [];
        for (const g of GRUPOS) {
            const v = Math.max(...g.clases.map((c) => p[c] ?? 0)), previo = this.antes.get(g.clave) ?? 0;
            this.antes.set(g.clave, v);
            if (!this.vigila.has(g.clave)) continue;
            if (!(v >= CLARO || (v >= DUDOSO && previo >= DUDOSO))) continue;
            const u = this.ultimo.get(g.clave);
            if (u !== undefined && t - u < PAUSA_MS) continue;
            this.ultimo.set(g.clave, t);
            sale.push({ clave: g.clave, nombre: g.nombre, puntaje: v, t });
        }
        return sale;
    }
}

/** Los tres grupos que más suenan ahora, para mostrar qué está oyendo. */
export function ahora(p: Float32Array): { clave: string; nombre: string; puntaje: number }[] {
    return GRUPOS.map((g) => ({ clave: g.clave, nombre: g.nombre, puntaje: Math.max(...g.clases.map((c) => p[c] ?? 0)) })).sort((a, b) => b.puntaje - a.puntaje).slice(0, 3);
}
