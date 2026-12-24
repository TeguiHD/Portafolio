/**
 * «Cuenta»: de rectángulos sueltos a cosas que se siguen, y de ahí a cuántas cruzan una línea. El detector mira cada
 * cuadro por separado y no sabe que el auto de este es el mismo del anterior; eso se decide aquí. Las medidas van en
 * anchos de imagen: x de 0 a 1, y de 0 a alto/ancho, así una distancia vale lo mismo en las dos direcciones.
 */
export type Tipo = "persona" | "vehiculo" | "bici";
export interface Caja { x: number; y: number; w: number; h: number; tipo: Tipo; p: number }
export interface Punto { x: number; y: number }
export interface Linea { a: Punto; b: Punto }
/** Hacia qué lado se cruzó: 1 va hacia la derecha de la línea, mirando de a hacia b; -1, al revés. */
export type Sentido = 1 | -1;
export interface Cruce { t: number; tipo: Tipo; sentido: Sentido; id: number }

interface Huella extends Caja { id: number; vx: number; vy: number; t: number; visto: number; veces: number; votos: Record<Tipo, number>; /** El último lado de la línea en que estuvo de verdad, y dónde. */ lado: Sentido | 0; ancla: Punto; rastro: Punto[] }

/** Una detección segura abre una huella nueva; una dudosa solo sirve para no perder una que ya existe (la idea de ByteTrack, 2021). */
const SEGURA = 0.35, NACE = 0.4, OLVIDO = 0.9, PARES = 2, MARGEN = 0.006, RASTRO = 24;

const cubre = (a: Caja, b: Caja): number => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 0 && h > 0 ? w * h : 0; };
export const traslape = (a: Caja, b: Caja): number => { const i = cubre(a, b); return i / (a.w * a.h + b.w * b.h - i || 1); };
/** Donde toca el suelo: es el punto que cruza la línea, porque la línea se dibuja sobre el piso. */
export const pie = (c: Caja): Punto => ({ x: c.x + c.w / 2, y: c.y + c.h });

/** El detector a veces da dos nombres a lo mismo (auto y camión): queda el más seguro. */
export function sinRepetir(cajas: Caja[]): Caja[] {
    const quedan: Caja[] = [];
    for (const c of [...cajas].sort((a, b) => b.p - a.p)) if (!quedan.some((q) => q.tipo === c.tipo && traslape(q, c) > 0.5)) quedan.push(c);
    return quedan;
}

/** De qué lado de la línea está un punto, y a qué distancia. */
const aLaDerecha = (l: Linea, p: Punto): number => { const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y; return (dx * (p.y - l.a.y) - dy * (p.x - l.a.x)) / (Math.hypot(dx, dy) || 1); };
/** Si el tramo de p a q corta la línea entre sus dos puntas, y no en su prolongación. */
function corta(l: Linea, p: Punto, q: Punto): boolean {
    const dp = aLaDerecha(l, p), dq = aLaDerecha(l, q); if (dp === dq) return false;
    const k = dp / (dp - dq), c = { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k }, dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, s = ((c.x - l.a.x) * dx + (c.y - l.a.y) * dy) / (dx * dx + dy * dy || 1);
    return k >= 0 && k <= 1 && s >= 0 && s <= 1;
}

export class Seguidor {
    private huellas: Huella[] = []; private siguiente = 1; linea: Linea;
    constructor(linea: Linea) { this.linea = linea; }

    /** Al mover la línea, cada cosa parte de cero respecto de ella: nada cruza porque la línea le pasó por encima. */
    mover(linea: Linea) { this.linea = linea; for (const h of this.huellas) { h.lado = 0; h.ancla = pie(h); } }
    vaciar() { this.huellas = []; }

    /** Dónde debería ir cada cosa en el momento t. */
    donde(t: number): (Caja & { id: number; rastro: Punto[] })[] {
        return this.huellas.filter((h) => h.veces >= PARES && t - h.visto < 0.45).map((h) => { const d = Math.min(0.3, Math.max(0, t - h.t)); return { id: h.id, tipo: h.tipo, p: h.p, x: h.x + h.vx * d, y: h.y + h.vy * d, w: h.w, h: h.h, rastro: h.rastro }; });
    }

    /** Un cuadro nuevo, con lo que vio el detector en el segundo t. Devuelve quién cruzó. */
    pasar(vistas: Caja[], t: number): Cruce[] {
        const cajas = sinRepetir(vistas), libres = new Set(this.huellas), va = new Map(this.huellas.map((h) => { const d = Math.min(OLVIDO, t - h.t); return [h, { ...h, x: h.x + h.vx * d, y: h.y + h.vy * d }] as const; }));
        const cruces: Cruce[] = [], toma = (c: Caja, h: Huella) => { libres.delete(h); this.sumar(h, c, t); const x = this.cruza(h, t); if (x) cruces.push(x); };
        for (const [desde, hasta] of [[SEGURA, 2], [0, SEGURA]] as const) {
            const pares: [number, Caja, Huella][] = [];
            for (const c of cajas) if (c.p >= desde && c.p < hasta) for (const h of libres) { const v = this.parecido(va.get(h)!, c, t - h.visto); if (v > 0) pares.push([v, c, h]); }
            const usadas = new Set<Caja>(); for (const [, c, h] of pares.sort((a, b) => b[0] - a[0])) if (!usadas.has(c) && libres.has(h)) { usadas.add(c); toma(c, h); }
            if (desde) for (const c of cajas) if (c.p >= NACE && !usadas.has(c)) this.huellas.push({ ...c, id: this.siguiente++, vx: 0, vy: 0, t, visto: t, veces: 1, votos: { persona: 0, vehiculo: 0, bici: 0, [c.tipo]: c.p }, lado: 0, ancla: pie(c), rastro: [pie(c)] });
        }
        this.huellas = this.huellas.filter((h) => t - h.visto < (h.veces < PARES ? 0.35 : OLVIDO)); return cruces;
    }

    /** Cuánto calza una detección con el lugar donde se esperaba esa cosa: traslape, o cercanía si es chica y va rápido. */
    private parecido(h: Caja, c: Caja, sinVer: number): number {
        if ((h.tipo === "persona") !== (c.tipo === "persona")) return 0;
        const talla = Math.sqrt((c.w * c.h) / (h.w * h.h)); if (talla < 0.45 || talla > 2.2) return 0;
        const i = traslape(h, c), lejos = Math.hypot(h.x + h.w / 2 - c.x - c.w / 2, h.y + h.h / 2 - c.y - c.h / 2) / Math.max(0.02, Math.hypot(h.w, h.h));
        return i > 0.15 ? 1 + i : lejos < 0.6 + sinVer * 0.5 ? 1 - lejos / 1.2 : 0;
    }

    private sumar(h: Huella, c: Caja, t: number) {
        const d = Math.max(0.02, t - h.t), k = h.veces < 3 ? 0.7 : 0.4, cx = h.x + h.w / 2, cy = h.y + h.h / 2, nx = (c.x + c.w / 2 - cx) / d, ny = (c.y + c.h / 2 - cy) / d;
        h.vx += (nx - h.vx) * k; h.vy += (ny - h.vy) * k; h.x = c.x; h.y = c.y; h.w += (c.w - h.w) * 0.6; h.h += (c.h - h.h) * 0.6; h.x = c.x + c.w / 2 - h.w / 2; h.y = c.y + c.h - h.h;
        h.p = c.p; h.t = h.visto = t; h.veces++; h.votos[c.tipo] += c.p; h.tipo = (Object.keys(h.votos) as Tipo[]).reduce((a, b) => (h.votos[b] > h.votos[a] ? b : a));
        h.rastro.push(pie(h)); if (h.rastro.length > RASTRO) h.rastro.shift();
    }

    private cruza(h: Huella, t: number): Cruce | null {
        const p = pie(h), d = aLaDerecha(this.linea, p); if (Math.abs(d) < MARGEN) return null;
        const lado = d > 0 ? 1 : -1, antes = h.lado, de = h.ancla; h.lado = lado; h.ancla = p;
        return antes && antes !== lado && h.veces >= PARES && corta(this.linea, de, p) ? { t, tipo: h.tipo, sentido: lado, id: h.id } : null;
    }
}

const RUMBOS = { derecha: "Hacia la derecha", izquierda: "Hacia la izquierda", abajo: "Hacia abajo", arriba: "Hacia arriba" } as const;
/** Hacia dónde va, en la imagen, quien cruza en ese sentido: el ángulo en grados para la flecha y su nombre. */
export function rumbo(l: Linea, sentido: Sentido): { nombre: string; giro: number } {
    const x = -(l.b.y - l.a.y) * sentido, y = (l.b.x - l.a.x) * sentido;
    return { nombre: Math.abs(x) > Math.abs(y) ? (x > 0 ? RUMBOS.derecha : RUMBOS.izquierda) : y > 0 ? RUMBOS.abajo : RUMBOS.arriba, giro: Math.round((Math.atan2(y, x) * 180) / Math.PI) };
}

/** Los cruces repartidos en tramos parejos, del largo que deje entre 6 y 30 barras. */
export function tramos(cruces: Cruce[], hasta: number): { largo: number; cuantos: number[] } {
    const largo = [5, 10, 30, 60, 300, 900, 1800, 3600].find((s) => hasta / s <= 30) ?? 7200, cuantos = Array<number>(Math.max(1, Math.ceil(hasta / largo))).fill(0);
    for (const c of cruces) cuantos[Math.min(cuantos.length - 1, Math.floor(c.t / largo))]!++;
    return { largo, cuantos };
}

export const NOMBRE_TIPO: Record<Tipo, [uno: string, varios: string]> = { vehiculo: ["Vehículo", "Vehículos"], persona: ["Persona", "Personas"], bici: ["Bicicleta", "Bicicletas"] };
const dos = (n: number) => String(n).padStart(2, "0");
/** Una fila por cruce. Con la cámara va la hora del reloj; en un video, el momento del video. */
export function csv(cruces: Cruce[], nombres: Record<Sentido, string>, empezo: Date | null): string {
    const cuando = (t: number) => { if (!empezo) return `${dos(Math.floor(t / 3600))}:${dos(Math.floor(t / 60) % 60)}:${dos(Math.floor(t % 60))}`; const d = new Date(empezo.getTime() + t * 1000); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())} ${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`; };
    return `\ufeff${[["Momento", "Qué", "Sentido"], ...cruces.map((c) => [cuando(c.t), NOMBRE_TIPO[c.tipo][0], nombres[c.sentido]])].map((f) => f.join(";")).join("\r\n")}\r\n`;
}
