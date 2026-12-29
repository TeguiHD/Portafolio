/**
 * El fondo del mapa: tierra, agua, calles y casas. Es una imagen más grande que la pantalla: mientras el mapa se mueve solo se corre o se estira.
 *
 * Se hace por partes, una tesela a la vez y con un tope de tiempo por cuadro, en una hoja de atrás que recién se muestra al terminar. Al arrastrar
 * se copia lo que sirve y se dibuja solo la franja nueva; al llegar una tesela, solo su cuadro.
 */
import { Camara, cercaDe, entre, teselasDe, type Lugar } from "../mercator";
import { NIVEL_CASAS, NIVEL_MAXIMO } from "../niveles";
import type { Marco } from "../rotulos";
import type { Almacen, Tesela } from "./almacen";
import { LADO, pintaAgua, pintaCasas, pintaLimites, pintaSuelo, pintaVias, type Dibujo } from "./calles";

export const TONOS = ["mar", "tierra", "verde", "via", "calle", "limite", "nombre", "velo", "fuego", "brasa", "sismo", "agua", "luz", "aire", "viento", "azul", "amarilla", "naranja", "roja", "marca", "tinta", "borde", "avenida", "pista", "casa", "arena", "hielo", "salud", "tren", "rio", "apagado"] as const;
export type Tono = (typeof TONOS)[number];
export type Colores = Record<Tono, string>;
/** Lo que necesita quien dibuja en el fondo. No es el mapa que se mueve: es donde estaba al empezar a dibujar. */
export interface Vista { readonly x: number; readonly y: number; readonly z: number; readonly w: number; readonly escala: number; tono(k: Tono): string }
/** Lo que va entre la tierra y el agua: el relieve, los árboles, la gente. */
export interface Relleno { /** El verde de OpenStreetMap se confundiría con lo suyo. */ sinVerde: boolean; pinta(c: CanvasRenderingContext2D, m: Vista, ancho: number, alto: number): void }

/** Cuánto sobra a cada lado, en fracción de la pantalla. */
export const MARGEN = 0.3;
/** Desde qué nivel se dibujan los edificios. */
export const CON_CASAS = 15.6;
/** La tesela 0 no trae nombres de países: el mundo entero se arma con las cuatro del nivel 1. */
export const nivelDe = (z: number) => entre(Math.round(z) - 1, 1, NIVEL_MAXIMO);
/** Cuántos niveles se puede agrandar un camino. El del mapa del mundo queda hasta 150 m corrido del verdadero: de más cerca parecería una calle, a una cuadra de donde está. */
const AGRANDA = 3;
/** Menos que esto es el mismo nivel. */
export const IGUAL = 1e-3;

class Hoja {
    readonly t = document.createElement("canvas");
    readonly c: CanvasRenderingContext2D;
    /** Qué parte del mundo tiene dibujada. Null: nada todavía. */
    f: Camara | null = null;
    dpr = 1;
    constructor(alfa: boolean) { this.c = this.t.getContext("2d", { alpha: alfa })!; }
    mide(w: number, h: number, dpr: number): void { this.dpr = dpr; this.t.width = Math.round(w * (1 + 2 * MARGEN) * dpr); this.t.height = Math.round(h * (1 + 2 * MARGEN) * dpr); this.f = null; }
    /** La cámara de esta hoja mirando adonde mira `m`. */
    foto(m: Camara): Camara { return new Camara(m.x, m.y, m.z, this.t.width / this.dpr, this.t.height / this.dpr); }
    /** Dónde cae la hoja vista desde `m`. Al mismo nivel, en píxeles enteros: si no, las letras salen borrosas. */
    caja(m: Camara): Marco | null {
        const f = this.f;
        if (!f) return null;
        const k = 2 ** (m.z - f.z), E = m.escala, x = (cercaDe(f.x, m.x) - m.x) * E + (m.w - f.w * k) / 2, y = (f.y - m.y) * E + (m.h - f.h * k) / 2;
        if (Math.abs(m.z - f.z) > IGUAL) return [x, y, x + f.w * k, y + f.h * k];
        const X = Math.round(x * this.dpr) / this.dpr, Y = Math.round(y * this.dpr) / this.dpr;
        return [X, Y, X + f.w, Y + f.h];
    }
    /** Cuántos píxeles faltan para que se acabe por algún lado. Negativo: ya se ve el borde. */
    sobra(m: Camara): number { const b = this.caja(m); return b ? Math.min(-b[0], -b[1], b[2] - m.w, b[3] - m.h) : -1; }
    pega(c: CanvasRenderingContext2D, m: Camara): void { const b = this.caja(m); if (b) c.drawImage(this.t, b[0], b[1], b[2] - b[0], b[3] - b[1]); }
}

/** El pedazo de una tesela que toca dibujar, en píxeles reales de la hoja. */
interface Trozo { l: Lugar; caja: Marco }
const clave = (l: Lugar) => `${l.X}/${l.y}`;
const cruza = (a: Marco, b: Marco): Marco | null => { const r: Marco = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]; return r[0] < r[2] && r[1] < r[3] ? r : null; };

export class Fondo {
    bajo: Relleno | null = null;
    /** Rehacerlo entero aunque nadie se mueva: cambiaron los colores o lo que va debajo. */
    viejo = true;
    private hoja = new Hoja(false); private otra = new Hoja(false);
    private obra: Generator<void> | null = null;
    /** Con qué se dibujó cada tesela de la hoja: si ahora hay algo mejor, se repinta. */
    private hecho = new Map<string, string>();
    constructor(private readonly calles: Almacen, private readonly casas: Almacen, private readonly col: Colores) {}

    mide(w: number, h: number, dpr: number): void { this.obra = null; this.hoja.mide(w, h, dpr); this.otra.mide(w, h, dpr); }
    pega(c: CanvasRenderingContext2D, m: Camara): void { this.hoja.pega(c, m); }
    sobra(m: Camara): number { return this.hoja.sobra(m); }

    /** Trabaja hasta la hora dicha. Verdadero si quedó algo por hacer. */
    avanza(m: Camara, quieto: boolean, hasta: number): boolean {
        // Lo que se empezó mirando a otra parte ya no sirve.
        const p = this.otra.f;
        if (this.obra && p && (Math.abs(p.z - m.z) > 1 || this.otra.sobra(m) < -Math.min(m.w, m.h) / 2)) { this.obra = null; this.otra.f = null; this.viejo = true; }
        this.obra ??= this.elige(m, quieto);
        while (this.obra && performance.now() < hasta) if (this.obra.next().done) { this.obra = this.elige(m, quieto); }
        return this.obra !== null;
    }
    private elige(m: Camara, quieto: boolean): Generator<void> | null {
        const f = this.hoja.f, dz = f ? Math.abs(m.z - f.z) : 9, sobra = this.hoja.sobra(m);
        if (!f || dz > 0.5 || (sobra < 0 && dz > IGUAL) || sobra < -Math.min(m.w, m.h) * MARGEN || (quieto && (this.viejo || dz > IGUAL))) return this.entera(m);
        if (dz <= IGUAL && sobra < Math.min(m.w, m.h) * MARGEN * 0.45) return this.corre(m, f);
        const faltan = this.trozos(f).filter((t) => this.hecho.get(clave(t.l)) !== this.etiqueta(f, t.l));
        return faltan.length ? this.parcha(f, faltan) : null;
    }

    /** Todo de nuevo, sobre lo anterior estirado: donde falte una tesela se sigue viendo algo. */
    private *entera(m: Camara): Generator<void> {
        const h = this.otra, f = h.foto(m), hecho = new Map<string, string>();
        this.viejo = false; h.f = f;
        h.c.setTransform(h.dpr, 0, 0, h.dpr, 0, 0);
        h.c.fillStyle = this.col.tierra; h.c.fillRect(0, 0, f.w, f.h);
        this.hoja.pega(h.c, f);
        yield* this.pinta(h, f, this.trozos(f), hecho, null);
        this.muestra(hecho);
    }
    /** Copia lo que sirve y dibuja las franjas que aparecen. */
    private *corre(m: Camara, f: Camara): Generator<void> {
        const h = this.otra, E = f.escala * h.dpr, W = h.t.width, H = h.t.height, dx = Math.round((cercaDe(m.x, f.x) - f.x) * E), dy = Math.round((m.y - f.y) * E);
        const n = new Camara(f.x + dx / E, f.y + dy / E, f.z, f.w, f.h), hecho = new Map<string, string>();
        h.f = n;
        h.c.setTransform(1, 0, 0, 1, 0, 0);
        h.c.drawImage(this.hoja.t, -dx, -dy);
        const x0 = Math.max(0, -dx), x1 = Math.min(W, W - dx), franjas = ([[0, 0, x0, H], [x1, 0, W, H], [x0, 0, x1, Math.max(0, -dy)], [x0, Math.min(H, H - dy), x1, H]] as Marco[]).filter((b) => b[0] < b[2] && b[1] < b[3]);
        const todos = this.trozos(n), nuevos = franjas.flatMap((b) => todos.flatMap((t) => { const c = cruza(t.caja, b); return c ? [{ l: t.l, caja: c }] : []; })), antes = this.hecho;
        yield* this.pinta(h, n, nuevos, hecho, franjas);
        // Un cuadro que ya estaba queda como estaba; si lo nuevo salió de otra tesela, mitad y mitad: que se repinte.
        for (const { l } of todos) { const k = clave(l), a = antes.get(k), b = hecho.get(k); if (a !== undefined) hecho.set(k, b === undefined || a === b ? a : "mitad"); }
        this.muestra(hecho);
    }
    /** Encima de lo que se está viendo, un cuadro entero por vez. */
    private *parcha(f: Camara, trozos: Trozo[]): Generator<void> { for (const t of trozos) { for (const paso of this.pinta(this.hoja, f, [t], this.hecho, [t.caja])) void paso; yield; } }
    private muestra(hecho: Map<string, string>): void { [this.hoja, this.otra] = [this.otra, this.hoja]; this.otra.f = null; this.hecho = hecho; }

    private trozos(f: Camara): Trozo[] {
        const Z = nivelDe(f.z), n = 2 ** Z, { dpr, t: { width, height } } = this.hoja, E = f.escala, x0 = f.w / 2 - f.x * E, y0 = f.h / 2 - f.y * E, todo: Marco = [0, 0, width, height];
        // El corte cae en un píxel entero, el mismo para las dos vecinas: no queda costura.
        const X = (i: number) => Math.round(((i / n) * E + x0) * dpr), Y = (i: number) => Math.round(((i / n) * E + y0) * dpr);
        return teselasDe(f, Z).flatMap((l) => { const caja = cruza([X(l.X), Y(l.y), X(l.X + 1), Y(l.y + 1)], todo); return caja ? [{ l, caja }] : []; });
    }
    /** La tesela, o la de más lejos que ya haya llegado, y cuántos niveles más arriba está. */
    private mejor(l: Lugar): { t: Tesela; q: number } | null { for (let q = 0; q <= l.z; q++) { const t = this.calles.ve(l.z - q, l.x >> q, l.y >> q); if (t?.d) return { t, q }; } return null; }
    private casasDe(f: Camara, l: Lugar): { i: number; j: number; d: Dibujo }[] {
        if (l.z !== NIVEL_CASAS - 1 || f.z < CON_CASAS) return [];
        return [0, 1, 2, 3].flatMap((k) => { const i = k & 1, j = k >> 1, d = this.casas.ve(NIVEL_CASAS, 2 * l.x + i, 2 * l.y + j)?.d; return d ? [{ i, j, d }] : []; });
    }
    private etiqueta(f: Camara, l: Lugar): string { const b = this.mejor(l); return b ? `${b.q}:${this.casasDe(f, l).length}` : ""; }

    private *pinta(h: Hoja, f: Camara, trozos: readonly Trozo[], hecho: Map<string, string>, zona: readonly Marco[] | null): Generator<void> {
        const { c, dpr } = h, { col } = this, E = f.escala, z = f.z;
        /** Deja el lienzo en las unidades de una tesela, recortado al trozo. */
        const en = (t: Trozo, tz: number, tx: number, ty: number, dibuja: (s: number) => void) => {
            const lado = E / 2 ** tz, s = lado / LADO, [x0, y0, x1, y1] = t.caja;
            c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
            c.setTransform(s * dpr, 0, 0, s * dpr, (tx * lado - f.x * E + f.w / 2) * dpr, (ty * lado - f.y * E + f.h / 2) * dpr);
            dibuja(s); c.restore();
        };
        const usa = trozos.map((t) => ({ t, b: this.mejor(t.l) })), de = (l: Lugar, q: number) => [l.z - q, l.X >> q, l.y >> q] as const;
        for (const { t, b } of usa) {
            if (!b) continue;
            en(t, ...de(t.l, b.q), () => { c.fillStyle = col.tierra; c.fillRect(-LADO, -LADO, 3 * LADO, 3 * LADO); pintaSuelo(c, b.t.d!, col, z, this.bajo?.sinVerde ?? false); });
            yield;
        }
        if (this.bajo) {
            c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
            if (zona) { c.beginPath(); for (const [x0, y0, x1, y1] of zona) c.rect(x0, y0, x1 - x0, y1 - y0); c.clip(); }
            c.setTransform(dpr, 0, 0, dpr, 0, 0);
            this.bajo.pinta(c, { x: f.x, y: f.y, z, w: f.w / (1 + 2 * MARGEN), escala: E, tono: (k) => col[k] }, f.w, f.h);
            c.restore();
            yield;
        }
        for (const { t, b } of usa) {
            if (!b) { hecho.set(clave(t.l), ""); continue; }
            const d = b.t.d!, casas = this.casasDe(f, t.l);
            en(t, ...de(t.l, b.q), (s) => pintaAgua(c, d, col, z, s));
            for (const k of casas) en(t, NIVEL_CASAS, 2 * t.l.X + k.i, 2 * t.l.y + k.j, () => pintaCasas(c, k.d, col, z));
            if (b.q <= AGRANDA) en(t, ...de(t.l, b.q), (s) => { pintaVias(c, d, col, z, s); pintaLimites(c, d, col, z, s); });
            hecho.set(clave(t.l), `${b.q}:${casas.length}`);
            yield;
        }
    }
}
