/**
 * «Oído», la parte sin micrófono ni DOM: qué sonidos conoce, los modos, y cuándo un puntaje se vuelve un suceso con su
 * principio y su fin. El modelo (frame_mn10, en public/ia/oido.worker.js) da un puntaje por sonido cada 0,48 segundos.
 */
export const HZ = 16000;
/** Un cuadro del modelo son 40 ms; se promedian de a doce. */
export const CUADRO = 640, POR_PASO = 12, PASO = CUADRO * POR_PASO, PASO_S = PASO / HZ;
/** Lo que el modelo escucha de una vez con el micrófono abierto, y lo que se deja sin usar al final para que alcance a oír lo que sigue. */
export const VENTANA_VIVO = 64000, MARGEN = 7680;

export type Familia = "Casa" | "Personas" | "Animales" | "Calle y cielo" | "Tiempo" | "Tuyos";
export interface Sonido {
    clave: string; nombre: string; familia: Familia;
    /** Las salidas del modelo que lo forman, cada una con el puntaje desde el que cuenta: el sonido vale 1 justo en ese punto. */
    clases: [indice: number, umbral: number][];
    /** Desde qué valor cuenta cuando se pide oír más y cuando se pide molestar menos. Sale de scripts/modelos/oido-medir.py. */
    cortes: [mas: number, menos: number];
    /** Lo mismo para el micrófono: con cuatro segundos a la vista el modelo se entusiasma más que con el audio completo. */
    vivo: [normal: number, mas: number, menos: number];
    /** Los ruidos largos (un auto, la lluvia) tienen que durar un poco: si no, cualquier roce parece uno. */
    largo?: true;
    /** Vuelve a avisar cada minuto mientras siga sonando. */
    insiste?: true;
    /** Nunca guarda un trozo de audio, y ningún modo lo trae puesto: hay que elegirlo a mano. */
    reservado?: true;
}
export const SONIDOS: Sonido[] = [
    { clave: "timbre", nombre: "Timbre", familia: "Casa", clases: [[135, 0.0284], [127, 0.0152], [126, 0.1329]], vivo: [2.18, 0.53, 3.09], cortes: [0.17, 3.73] },
    { clave: "puerta", nombre: "Golpes en la puerta", familia: "Casa", clases: [[228, 0.0259]], vivo: [1.75, 0.49, 3.71], cortes: [0.28, 1.64] },
    { clave: "alarma", nombre: "Alarma de humo o de incendio", familia: "Casa", clases: [[339, 0.0058], [162, 0.0419]], vivo: [1.28, 0.42, 2.99], cortes: [0.26, 3.41], insiste: true },
    { clave: "telefono", nombre: "Teléfono que suena", familia: "Casa", clases: [[300, 0.0167], [379, 0.0062], [378, 0.0062], [68, 0.0062]], vivo: [2.3, 0.84, 8.15], cortes: [0.43, 2.13] },
    { clave: "pitido", nombre: "Pitido de un aparato", familia: "Casa", clases: [[26, 0.0592], [246, 0.0083], [298, 0.0088]], vivo: [2.04, 1.03, 6.35], cortes: [0.36, 2.52] },
    { clave: "vidrio", nombre: "Vidrio que se quiebra", familia: "Casa", clases: [[182, 0.0164]], vivo: [0.85, 0.33, 4.27], cortes: [0.24, 2.89] },
    { clave: "puertazo", nombre: "Portazo", familia: "Casa", clases: [[333, 0.0247]], vivo: [1.42, 0.33, 4.33], cortes: [0.17, 3.89] },
    { clave: "agua", nombre: "Llave de agua abierta", familia: "Casa", clases: [[414, 0.0045]], vivo: [1.07, 0.39, 2.71], cortes: [0.33, 3.28], largo: true },
    { clave: "tecleo", nombre: "Tecleo", familia: "Casa", clases: [[102, 0.0097], [403, 0.004]], vivo: [2.01, 0.54, 5.87], cortes: [0.58, 2.97], largo: true },
    { clave: "bebe", nombre: "Llanto de guagua", familia: "Personas", clases: [[16, 0.0053]], vivo: [0.7, 0.31, 4.79], cortes: [0.28, 6.78], insiste: true },
    { clave: "grito", nombre: "Gritos", familia: "Personas", clases: [[442, 0.0054], [316, 0.0196], [321, 0.0355]], vivo: [1.44, 0.5, 3.6], cortes: [0.31, 3.08] },
    { clave: "tos", nombre: "Tos o estornudo", familia: "Personas", clases: [[105, 0.022], [342, 0.0158]], vivo: [2.57, 0.72, 6.81], cortes: [0.29, 3.79] },
    { clave: "ronquido", nombre: "Ronquidos", familia: "Personas", clases: [[345, 0.0107]], vivo: [9.37, 1.94, 25.03], cortes: [0.41, 2.63] },
    { clave: "pasos", nombre: "Pasos", familia: "Personas", clases: [[411, 0.0656]], vivo: [1.24, 0.63, 2.92], cortes: [0.47, 2.58] },
    { clave: "risa", nombre: "Risas", familia: "Personas", clases: [[229, 0.0985], [179, 0.0124]], vivo: [1.4, 0.32, 2.75], cortes: [0.28, 3.33] },
    { clave: "voz", nombre: "Alguien habla", familia: "Personas", clases: [[238, 0.1142], [157, 0.0534], [78, 0.0183]], vivo: [0.94, 0.43, 2.37], cortes: [0.36, 1.87], largo: true, reservado: true },
    { clave: "perro", nombre: "Perro que ladra", familia: "Animales", clases: [[44, 0.004], [20, 0.0153]], vivo: [1.18, 0.35, 12.17], cortes: [0.25, 4.41] },
    { clave: "gato", nombre: "Gato que maúlla", familia: "Animales", clases: [[64, 0.0287], [244, 0.0173]], vivo: [4.5, 0.66, 25.44], cortes: [0.15, 9.92] },
    { clave: "ave", nombre: "Pájaros", familia: "Animales", clases: [[34, 0.1648], [84, 0.0943], [32, 0.0074]], vivo: [1.24, 0.86, 2.42], cortes: [0.45, 1.57] },
    { clave: "auto", nombre: "Auto, micro o camión", familia: "Calle y cielo", clases: [[60, 0.0129], [399, 0.0228], [58, 0.1332], [50, 0.0325], [393, 0.0299]], vivo: [1.47, 0.67, 2.25], cortes: [0.48, 2.11], largo: true },
    { clave: "moto", nombre: "Moto", familia: "Calle y cielo", clases: [[251, 0.0103]], vivo: [2.03, 0.78, 5.77], cortes: [0.39, 3.68], largo: true },
    { clave: "bocina", nombre: "Bocina", familia: "Calle y cielo", clases: [[407, 0.0331]], vivo: [3.94, 0.56, 11.95], cortes: [0.29, 8.92] },
    { clave: "sirena", nombre: "Sirena", familia: "Calle y cielo", clases: [[330, 0.0258], [9, 0.004]], vivo: [2.9, 0.92, 5.77], cortes: [0.4, 4.01] },
    { clave: "avion", nombre: "Avión", familia: "Calle y cielo", clases: [[4, 0.019], [166, 0.0103]], vivo: [3.53, 1.16, 8.11], cortes: [0.38, 2.24], largo: true },
    { clave: "helicoptero", nombre: "Helicóptero", familia: "Calle y cielo", clases: [[198, 0.006]], vivo: [3.26, 1.49, 4.74], cortes: [0.43, 1.63], largo: true },
    { clave: "tren", nombre: "Tren o metro", familia: "Calle y cielo", clases: [[394, 0.0424], [370, 0.0197], [95, 0.0074]], vivo: [3.06, 0.99, 6.34], cortes: [0.32, 4.48], largo: true },
    { clave: "fuegos", nombre: "Fuegos artificiales", familia: "Calle y cielo", clases: [[165, 0.0056], [164, 0.0131]], vivo: [3.19, 0.94, 15.99], cortes: [0.38, 2.34] },
    { clave: "lluvia", nombre: "Lluvia", familia: "Tiempo", clases: [[289, 0.0158], [291, 0.004]], vivo: [2.73, 0.8, 5.3], cortes: [0.4, 2.06], largo: true },
    { clave: "trueno", nombre: "Truenos", familia: "Tiempo", clases: [[385, 0.0054], [384, 0.0044]], vivo: [5.68, 2.19, 17.01], cortes: [0.55, 2.71] },
];
export const FAMILIAS: Familia[] = ["Casa", "Personas", "Animales", "Calle y cielo", "Tiempo"];
export const sonido = (clave: string) => SONIDOS.find((s) => s.clave === clave);

/** Qué hacer con cada sonido. Lo que no está en la lista se deja pasar. */
export type Que = "avisar" | "anotar";
export type Eleccion = Partial<Record<string, Que>>;
const eleccion = (avisar: string[], anotar: string[]): Eleccion => Object.fromEntries([...avisar.map((c) => [c, "avisar"]), ...anotar.map((c) => [c, "anotar"])]);
export interface Modo { clave: string; nombre: string; para: string; sonidos: Eleccion }
export const MODOS: Modo[] = [
    { clave: "casa", nombre: "Casa", para: "Para enterarte de quién llama o de qué salta mientras no puedes oír.", sonidos: eleccion(["timbre", "puerta", "telefono", "alarma", "bebe", "vidrio"], ["perro", "sirena", "pitido"]) },
    { clave: "guagua", nombre: "Guagua", para: "Con el teléfono en su pieza y la pantalla a la vista.", sonidos: eleccion(["bebe", "alarma", "vidrio"], ["tos", "perro", "puertazo"]) },
    { clave: "noche", nombre: "Noche", para: "Avisa lo urgente y deja anotado lo demás, para leerlo en la mañana.", sonidos: eleccion(["alarma", "vidrio", "timbre", "puerta", "grito"], ["ronquido", "tos", "bebe", "perro", "gato", "puertazo", "pasos", "auto", "moto", "sirena", "fuegos", "lluvia", "trueno"]) },
    { clave: "calle", nombre: "Calle", para: "Cuenta lo que pasa por afuera: autos, aviones, pájaros. No interrumpe.", sonidos: eleccion([], ["auto", "moto", "bocina", "sirena", "avion", "helicoptero", "tren", "perro", "ave", "fuegos"]) },
    { clave: "cocina", nombre: "Cocina", para: "Para lo que se olvida: el horno que pita, la llave corriendo.", sonidos: eleccion(["pitido", "alarma", "agua", "timbre"], ["vidrio", "telefono"]) },
];
/** El modo que calza justo con lo elegido, o null si es a medida. */
export const modoDe = (e: Eleccion) => MODOS.find((m) => SONIDOS.every((s) => m.sonidos[s.clave] === e[s.clave]))?.clave ?? null;

/** Más fino oye más cosas y también se equivoca más: con el micrófono, en los clips de prueba y con los primeros 25, de 62 a 84 de cada 100 sonidos, con 5 a 36 falsos en 1.000. */
export type Fineza = "menos" | "normal" | "mas";
export const corte = (s: Sonido, f: Fineza, vivo = false) => (vivo ? s.vivo : [1, ...s.cortes])[f === "normal" ? 0 : f === "mas" ? 1 : 2];
/** De 0 a 1, para mostrarlo: la mitad es justo el punto desde el que cuenta. */
export const certeza = (v: number) => v / (1 + v);

/** Un sonido que pasó, en segundos desde que se empezó a escuchar. `a` crece mientras sigue. */
export interface Suceso { clave: string; de: number; a: number; max: number }
/** Con esta pausa entre medio ya es otro suceso: un perro que ladra seguido cuenta una vez. */
const JUNTA_S = 4;
/** El mismo aviso no se repite antes de esto. */
export const PAUSA_S = 8;
const INSISTE_S = 60;

/** Lleva la cuenta paso a paso: qué está sonando, cuándo empezó y si toca avisar. */
export class Vigia {
    private abiertos = new Map<string, Suceso>();
    private seguidos = new Map<string, number>();
    private avisado = new Map<string, number>();
    constructor(public que: Eleccion, public fineza: Fineza = "normal", private readonly vivo = false, private readonly lista = SONIDOS) {}
    /** `p`: cuánto vale cada sonido, en el orden de la lista; `t`: en qué segundo empieza este paso. */
    oir(p: ArrayLike<number>, t: number): { nuevos: Suceso[]; cambio: boolean; avisos: Suceso[] } {
        const nuevos: Suceso[] = [], avisos: Suceso[] = [], fin = t + PASO_S; let cambio = false;
        this.lista.forEach((s, i) => {
            const q = this.que[s.clave], v = p[i] ?? 0, u = corte(s, this.fineza, this.vivo), va = this.abiertos.get(s.clave);
            if (!q) { this.abiertos.delete(s.clave); this.seguidos.delete(s.clave); return; }
            if (va && t - va.a >= JUNTA_S) { this.abiertos.delete(s.clave); }
            const sigue = this.abiertos.get(s.clave), n = v >= u ? (this.seguidos.get(s.clave) ?? 0) + 1 : 0; this.seguidos.set(s.clave, n);
            // Mientras suena basta con menos para seguir contándolo: un auto que se aleja es el mismo auto.
            if (sigue) { if (v >= u * 0.6) { sigue.a = fin; sigue.max = Math.max(sigue.max, v); cambio = true; } }
            else if (n >= (s.largo ? 3 : 1)) { const x = { clave: s.clave, de: Math.max(0, fin - n * PASO_S), a: fin, max: v }; this.abiertos.set(s.clave, x); nuevos.push(x); }
            const suena = this.abiertos.get(s.clave); if (q !== "avisar" || !suena || suena.a !== fin) return;
            const antes = this.avisado.get(s.clave), esNuevo = nuevos.includes(suena);
            if (antes === undefined ? esNuevo : esNuevo ? t - antes >= PAUSA_S : s.insiste && t - antes >= INSISTE_S) { this.avisado.set(s.clave, t); avisos.push(suena); }
        });
        return { nuevos, cambio: cambio || nuevos.length > 0, avisos };
    }
}
/** Todos los sucesos de un audio completo, en orden. `p` trae los puntajes de cada paso, uno detrás de otro. */
export function sucesosDe(p: Float32Array, que: Eleccion, fineza: Fineza): Suceso[] {
    const v = new Vigia(que, fineza), n = SONIDOS.length, sale: Suceso[] = [];
    for (let k = 0; k * n < p.length; k++) sale.push(...v.oir(p.subarray(k * n, (k + 1) * n), k * PASO_S).nuevos);
    return sale.sort((a, b) => a.de - b.de);
}
/** Un sonido propio lleva su nombre en lo anotado: así se sigue leyendo aunque después se borre. */
export const nombreDe = (a: { clave: string; nombre?: string }) => sonido(a.clave)?.nombre ?? a.nombre ?? a.clave;
/** Cuántas veces sonó cada cosa, de más a menos. */
export function cuenta(l: { clave: string; nombre?: string }[]): { clave: string; nombre: string; n: number }[] {
    const c = new Map<string, { nombre: string; n: number }>(); for (const s of l) { const x = c.get(s.clave); if (x) x.n++; else c.set(s.clave, { nombre: nombreDe(s), n: 1 }); }
    return [...c].map(([clave, x]) => ({ clave, ...x })).sort((a, b) => b.n - a.n);
}
/** Los que más suenan en este momento por el micrófono; 1 es justo desde donde cuenta. */
export const masAltos = (p: ArrayLike<number>, lista = SONIDOS, ver: (s: Sonido) => boolean = () => true, cuantos = 3) => lista.map((s, i) => ({ s, clave: s.clave, nombre: s.nombre, p: (p[i] ?? 0) / corte(s, "normal", true) })).filter((x) => ver(x.s)).map(({ clave, nombre, p: v }) => ({ clave, nombre, p: v })).sort((a, b) => b.p - a.p).slice(0, cuantos);

/** Si ahora toca escuchar según el horario, y cuándo cambia eso. «22:00» a «07:00» cruza la medianoche. */
export function enHorario(ahora: Date, desde: string, hasta: string): { dentro: boolean; cambia: Date } {
    const en = (hora: string, dias = 0) => { const [h, m] = hora.split(":").map(Number); const d = new Date(ahora); d.setDate(d.getDate() + dias); d.setHours(h, m, 0, 0); return d; };
    const proxima = (hora: string) => { const hoy = en(hora); return hoy > ahora ? hoy : en(hora, 1); };
    const empieza = proxima(desde), termina = proxima(hasta);
    // Si lo próximo que viene es el final, estamos dentro. Con las dos horas iguales se escucha siempre.
    const dentro = desde === hasta || termina < empieza;
    return { dentro, cambia: dentro ? termina : empieza };
}

/** «12 s», «3 min 20 s», «1 h 5 min». */
export function dura(s: number): string {
    const t = Math.max(1, Math.round(s)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), g = t % 60;
    return h ? `${h} h${m ? ` ${m} min` : ""}` : m ? `${m} min${g ? ` ${g} s` : ""}` : `${g} s`;
}

/** Lleva el audio del micrófono a 16 000 muestras por segundo, de a trozos: un filtro corta antes lo que no cabe, para que no se cuele como otro sonido. */
export class Remuestreo {
    private cola: Float32Array; private pos: number; private readonly r: number; private readonly nucleo: Float32Array[]; private static readonly FASES = 32;
    private readonly medio: number;
    constructor(hz: number, /** A qué frecuencia lleva el audio. */ a = HZ) {
        this.r = hz / a; const corte = Math.min(1, 1 / this.r) * 0.94; this.medio = Math.ceil(12 * Math.max(1, this.r));
        // Una tabla de sinc con ventana de Hann por cada fracción de muestra.
        this.nucleo = Array.from({ length: Remuestreo.FASES }, (_, f) => {
            const k = new Float32Array(this.medio * 2); let s = 0;
            for (let i = 0; i < k.length; i++) { const x = i - this.medio + 1 - f / Remuestreo.FASES, w = Math.abs(x) >= this.medio ? 0 : 0.5 + 0.5 * Math.cos((Math.PI * x) / this.medio); k[i] = w * (x === 0 ? corte : Math.sin(Math.PI * corte * x) / (Math.PI * x)); s += k[i]; }
            return k.map((v) => v / s);
        });
        this.cola = new Float32Array(this.medio); this.pos = this.medio;
    }
    pasar(x: Float32Array): Float32Array {
        const todo = new Float32Array(this.cola.length + x.length); todo.set(this.cola); todo.set(x, this.cola.length);
        const sale = new Float32Array(Math.max(0, Math.ceil((todo.length - this.medio - this.pos) / this.r) + 1)); let n = 0;
        while (Math.floor(this.pos) + this.medio < todo.length) {
            const f = Math.round((this.pos % 1) * Remuestreo.FASES), e = Math.floor(this.pos) + (f === Remuestreo.FASES ? 1 : 0), k = this.nucleo[f % Remuestreo.FASES];
            if (e + this.medio >= todo.length) break;
            let s = 0; for (let i = 0; i < k.length; i++) s += k[i] * todo[e - this.medio + 1 + i];
            sale[n++] = s; this.pos += this.r;
        }
        const corta = Math.max(0, Math.floor(this.pos) - this.medio); this.cola = todo.slice(corta); this.pos -= corta;
        return sale.slice(0, n);
    }
}
