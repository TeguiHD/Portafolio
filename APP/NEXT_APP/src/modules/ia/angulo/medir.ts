/**
 * «Ángulo»: de los puntos del cuerpo a cuánto se dobla una articulación. Se mide en la imagen, como lo haría alguien con un transportador sobre la foto,
 * y por eso la persona tiene que verse de lado: la profundidad que estima el modelo es demasiado inestable para medir con ella, y solo se usa para
 * avisar cuando un hueso apunta hacia la cámara. Todo va en anchos de imagen.
 */
export type Articulacion = "rodilla" | "cadera" | "codo" | "hombro";
export type Lado = "izquierda" | "derecha";
export interface Punto { x: number; y: number }
/** [x, y, cuánto se ve (0 a 1), y su lugar en metros: z, x, y]. */
export type Marca = readonly [number, number, number, number, number, number];
export type Cuerpo = readonly Marca[];

/** Los tres puntos de cada una (números de MediaPipe para el lado izquierdo; el derecho es el siguiente). El del medio es el que se dobla. */
const TRES: Record<Articulacion, readonly [number, number, number]> = { rodilla: [23, 25, 27], cadera: [11, 23, 25], codo: [11, 13, 15], hombro: [23, 11, 13] };
export const ARTICULACIONES = Object.keys(TRES) as Articulacion[];
const HOMBROS = [11, 12] as const, CADERAS = [23, 24] as const;

/** El ángulo como se anota en kinesiología: 0° con la pierna o el brazo estirado y crece al doblar. En el hombro, 0° con el brazo abajo y 180° arriba. */
export function anguloDe(a: Punto, b: Punto, c: Punto, art: Articulacion): number {
    const ux = a.x - b.x, uy = a.y - b.y, vx = c.x - b.x, vy = c.y - b.y, n = Math.hypot(ux, uy) * Math.hypot(vx, vy); if (!n) return 0;
    const dentro = Math.acos(Math.min(1, Math.max(-1, (ux * vx + uy * vy) / n))) * 180 / Math.PI; return art === "hombro" ? dentro : 180 - dentro;
}
export interface Medida { angulo: number; lado: Lado; puntos: [Punto, Punto, Punto]; /** Cuánto se ven los tres puntos, el que menos. */ visto: number; /** Por qué no conviene creerle, si hay motivo. */ duda: "tapado" | "de-frente" | null }

const VISTO = 0.5, ESCORZO = 0.6, DE_FRENTE = 0.55;
const largo = (c: Cuerpo, i: number, j: number) => Math.hypot(c[i]![0] - c[j]![0], c[i]![1] - c[j]![1]);
/** Qué parte de un hueso apunta hacia la cámara: 0 de lado, 1 de punta. */
const escorzo = (c: Cuerpo, i: number, j: number) => { const p = c[i]!, q = c[j]!, z = p[3] - q[3]; return Math.abs(z) / (Math.hypot(z, p[4] - q[4], p[5] - q[5]) || 1); };
/** Cuán de frente está el cuerpo: el ancho de hombros y caderas contra el alto del tronco. De lado baja de 0,4; de frente pasa de 0,6. */
export function deFrente(c: Cuerpo): number { const tronco = Math.hypot((c[11]![0] + c[12]![0] - c[23]![0] - c[24]![0]) / 2, (c[11]![1] + c[12]![1] - c[23]![1] - c[24]![1]) / 2); return tronco ? (largo(c, ...HOMBROS) + largo(c, ...CADERAS)) / 2 / tronco : 1; }

const vistoDe = (c: Cuerpo, art: Articulacion, lado: Lado) => Math.min(...TRES[art].map((i) => c[i + (lado === "derecha" ? 1 : 0)]![2]));
/** El lado que mejor se ve. Con `antes` no cambia por poco: de lado, una pierna tapa a la otra y se confunden. */
export function mejorLado(c: Cuerpo, art: Articulacion, antes?: Lado): Lado { const i = vistoDe(c, art, "izquierda"), d = vistoDe(c, art, "derecha"); if (antes) { const [este, otro] = antes === "izquierda" ? [i, d] : [d, i]; return otro > este + 0.25 ? (antes === "izquierda" ? "derecha" : "izquierda") : antes; } return i >= d ? "izquierda" : "derecha"; }

export function medir(c: Cuerpo, art: Articulacion, lado: Lado): Medida {
    const k = TRES[art].map((i) => i + (lado === "derecha" ? 1 : 0)) as [number, number, number], puntos = k.map((i) => ({ x: c[i]![0], y: c[i]![1] })) as [Punto, Punto, Punto], visto = vistoDe(c, art, lado);
    const punta = Math.max(escorzo(c, k[0], k[1]), escorzo(c, k[1], k[2])), frente = (art === "rodilla" || art === "cadera") && deFrente(c) > DE_FRENTE;
    return { angulo: anguloDe(...puntos, art), lado, puntos, visto, duda: visto < VISTO ? "tapado" : frente || punta > ESCORZO ? "de-frente" : null };
}

export interface Repeticion { /** El segundo del punto más doblado. */ t: number; maximo: number; minimo: number }
/** Cuánto tiene que doblarse y volver para que sea una repetición y no un temblor. */
const VAIVEN = 25;
/** El alisado mira a lo más cinco cuadros y a lo más 0,4 segundos: por cuadros solos, en un equipo lento la ventana dura más que el movimiento y se lo come. */
const VENTANA = 5, SEGUNDOS = 0.4, POCOS_POR_SEGUNDO = 4;
const mediana = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!;

/**
 * Lo que va midiendo: la curva sin saltos, el máximo, el mínimo y las repeticiones. Un cuadro donde el modelo confunde una pierna con la otra salta y
 * vuelve; la mediana de los últimos lo bota. Los cuadros con dudas no cuentan.
 */
export class Registro {
    readonly curva: { t: number; angulo: number }[] = []; readonly repeticiones: Repeticion[] = []; maximo: number | null = null; minimo: number | null = null;
    private ultimos: { t: number; v: number }[] = []; private vistos = 0; private sube = false; private alto = { t: 0, v: -Infinity }; private bajo = Infinity; private piso = Infinity;
    /** ¿Se alcanzaron a mirar tan pocos cuadros que el punto más doblado pudo pasar entre dos? */
    get pocos(): boolean { const n = this.curva.length; return n > 1 && (n - 1) / (this.curva[n - 1]!.t - this.curva[0]!.t || 1) < POCOS_POR_SEGUNDO; }
    /** Suma un cuadro y devuelve el ángulo ya alisado. */
    sumar(t: number, crudo: number): number {
        const u = this.curva.at(-1); if (u && t < u.t) return u.angulo;
        this.ultimos.push({ t, v: crudo }); this.ultimos = this.ultimos.filter((x) => t - x.t <= SEGUNDOS).slice(-VENTANA);
        // Con dos no hay valor del medio: vale el de ahora. Los dos primeros cuadros no se anotan, porque todavía no hay con qué comparar.
        const v = this.ultimos.length < 3 ? crudo : mediana(this.ultimos.map((x) => x.v)); if (++this.vistos < 3) return v;
        this.curva.push({ t, angulo: v }); this.maximo = Math.max(this.maximo ?? v, v); this.minimo = Math.min(this.minimo ?? v, v);
        if (this.sube) { if (v > this.alto.v) this.alto = { t, v }; else if (this.alto.v - v >= VAIVEN) { this.repeticiones.push({ t: this.alto.t, maximo: this.alto.v, minimo: this.piso }); this.sube = false; this.bajo = v; } }
        else if (v < this.bajo) this.bajo = v; else if (v - this.bajo >= VAIVEN) { this.sube = true; this.piso = this.bajo; this.alto = { t, v }; }
        return v;
    }
}

export const grados = (n: number) => `${Math.round(n)}°`;
export const NOMBRE: Record<Articulacion, string> = { rodilla: "Rodilla", cadera: "Cadera", codo: "Codo", hombro: "Hombro" };
/** «Rodilla derecha», «Codo derecho». */
export const nombreCon = (a: Articulacion, l: Lado) => `${NOMBRE[a]} ${a === "rodilla" || a === "cadera" ? l : l.replace(/a$/, "o")}`;

/** Lo que midió la CDC en más de 600 personas sanas de EE. UU.: el promedio al doblar todo lo que se puede, mujeres y hombres. */
export const REFERENCIA: Record<Articulacion, { que: string; jovenes: [number, number]; mayores: [number, number] }> = {
    rodilla: { que: "doblar la rodilla", jovenes: [141.9, 137.7], mayores: [137.8, 132.9] }, cadera: { que: "llevar el muslo hacia el pecho", jovenes: [133.8, 130.4], mayores: [130.8, 127.2] },
    codo: { que: "doblar el codo", jovenes: [150, 144.6], mayores: [148.3, 143.5] }, hombro: { que: "levantar el brazo hacia adelante", jovenes: [172, 168.8], mayores: [168.1, 164] },
};
export const csv = (r: Registro) => `segundo;grados\n${r.curva.map((p) => `${p.t.toFixed(2).replace(".", ",")};${p.angulo.toFixed(1).replace(".", ",")}`).join("\n")}\n`;

/** Una medición de una articulación, cuadro a cuadro. Los cuerpos se guardan aparte, así elegir otra articulación vuelve a medir lo mismo sin repetir el video. */
export class Sesion {
    readonly registro = new Registro(); medida: Medida | null = null; angulo: number | null = null; aviso: "nadie" | "tapado" | "de-frente" | null = null;
    private ahora?: Lado; private racha = 0; private cuantos = { izquierda: 0, derecha: 0 };
    constructor(readonly art: Articulacion, readonly elegido: Lado | "auto") {}
    static de(cuerpos: readonly { t: number; c: Cuerpo | null }[], art: Articulacion, elegido: Lado | "auto"): Sesion { const s = new Sesion(art, elegido); for (const { t, c } of cuerpos) s.ver(t, c); return s; }
    /** El lado que más se midió. */
    get lado(): Lado { return this.elegido !== "auto" ? this.elegido : this.cuantos.derecha > this.cuantos.izquierda ? "derecha" : this.cuantos.izquierda ? "izquierda" : this.ahora ?? "izquierda"; }
    ver(t: number, c: Cuerpo | null): void {
        if (!c) { this.medida = null; this.dudar("nadie"); return; }
        const lado = this.ahora = this.elegido === "auto" ? mejorLado(c, this.art, this.ahora) : this.elegido, m = this.medida = medir(c, this.art, lado);
        if (m.duda) this.dudar(m.duda); else { this.racha = 0; this.aviso = null; this.cuantos[lado]++; this.angulo = this.registro.sumar(t, m.angulo); }
    }
    /** Un cuadro malo no es motivo para avisar; medio segundo seguido, sí. */
    private dudar(por: "nadie" | "tapado" | "de-frente") { if (++this.racha >= 6) { this.aviso = por; this.angulo = null; } }
}

/** Los tres puntos, por su nombre: el del medio es el que se dobla. */
export const PUNTOS: Record<Articulacion, readonly [string, string, string]> = { rodilla: ["Cadera", "Rodilla", "Tobillo"], cadera: ["Hombro", "Cadera", "Rodilla"], codo: ["Hombro", "Codo", "Muñeca"], hombro: ["Cadera", "Hombro", "Codo"] };

/** Lo que se guarda en palabras. La página lo vuelve a leer (leerResumen) para comparar con las veces anteriores: si cambia uno, cambia el otro. */
export const resumen = (que: string, r: Pick<Registro, "maximo" | "minimo" | "repeticiones">) => `${que}: máximo ${grados(r.maximo ?? 0)}, mínimo ${grados(r.minimo ?? 0)}${r.repeticiones.length ? `, ${r.repeticiones.length} ${r.repeticiones.length === 1 ? "repetición" : "repeticiones"}` : ""}`;
export function leerResumen(texto: string): { que: string; maximo: number; minimo: number } | null { const m = /^(.+?): máximo (\d+)°, mínimo (\d+)°/.exec(texto); return m ? { que: m[1]!, maximo: +m[2]!, minimo: +m[3]! } : null; }
