/**
 * El mapa: un canvas 2D con teselas de OpenStreetMap servidas por este sitio, del mundo entero a la calle.
 *
 * En cada cuadro se pega el fondo, que se hace aparte y por partes (fondo.ts), y encima van los datos y los nombres. No supone ningún país: hacia
 * los lados el mundo da la vuelta.
 */
import { sinMovimiento } from "@/lib/movimiento";
import type { Parte } from "../clases";
import { esquina, type Esquina } from "../esquina";
import { Camara, cercaDe, entre, proyecta, teselasDe, type Punto } from "../mercator";
import { NIVEL_CASAS, NIVEL_MAXIMO, NIVEL_MUNDO } from "../niveles";
import { Almacen } from "./almacen";
import { Gestos, type Avisos } from "./gestos";
import { CON_CASAS, Fondo, IGUAL, MARGEN, nivelDe, TONOS, type Colores, type Relleno, type Tono } from "./fondo";
import { Nombres } from "./nombres";

export { desproyecta, proyecta, type Punto } from "../mercator";
export type { Relleno, Vista } from "./fondo";
export type Caja = readonly [x0: number, y0: number, x1: number, y1: number];

export interface Pintura {
    /** Bajo los nombres. */
    bajo?(c: CanvasRenderingContext2D, m: Lienzo): void;
    /** Sobre los nombres. */
    alto?(c: CanvasRenderingContext2D, m: Lienzo): void;
    /** Lo que no debe tapar ningún nombre. */
    ocupa?(m: Lienzo): Caja[];
}
export interface Opciones extends Avisos {
    centro: Punto;
    zoom: number;
    url: (parte: Parte, z: number, x: number, y: number) => string;
    /** Quien entrega las calles que el sitio no tiene, si quien mira lo aceptó. */
    afuera?: () => { antes: (z: number, x: number, y: number) => boolean; trae: (parte: Parte, z: number, x: number, y: number, senal: AbortSignal) => Promise<Uint8Array> } | null;
    /** Contorno de Chile en [lo, la], para lo que se dibuja solo dentro. */
    contorno?: readonly (readonly (readonly [number, number])[])[];
    alMover?: (m: Lienzo) => void;
    /** Quedó quieto y completo: es el momento de preguntar la esquina. */
    alListo?: (m: Lienzo) => void;
}

const suave = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** Sin moverse por este rato, el mapa se da por quieto y se rehace nítido. */
const REPOSO = 90;
/** Milisegundos de trabajo por cuadro, moviéndose y quieto. */
const AL_PASO = 6, CON_CALMA = 14, PARA_NOMBRES = 3;
/** Mientras llegan teselas los nombres se rehacen cada tanto, no con cada una. */
const ENTRE_NOMBRES = 160;
/** A más pantallas que estas no se vuela: se aparece allá. */
const LEJISIMOS = 60;

export class Lienzo extends Camara {
    readonly colores = {} as Colores;
    readonly zmax = 19;
    /** Lo que se ve viene en parte de OpenFreeMap: hay que nombrarlo. */
    ajena = false;
    /** En parte de lo que se ve no hay calles: es el mapa de más lejos, agrandado. */
    sinCalles = false;
    /** Nada pendiente: teselas, fondo ni nombres. */
    listo = false;

    private readonly c: CanvasRenderingContext2D;
    private readonly calles: Almacen; private readonly casas: Almacen;
    private readonly fondo: Fondo; private readonly nombres: Nombres;
    private readonly gestos: Gestos;
    private readonly fin = new AbortController();
    private readonly mide: ResizeObserver; private readonly tema: MutationObserver;
    private dpr = 1;
    private pinturas: Pintura[] = [];
    private destino: Camara | null = null;
    private cuadro = 0; private viaje = 0; private reposo = 0;
    private movido = 0; private avisado = "";
    private nivel = -1; private desde = 0;
    private llegadas = 0; private escritas = -1; private escrito = 0; private faltaban = true;

    constructor(readonly lienzo: HTMLCanvasElement, private readonly o: Opciones) {
        super(...proyecta(...o.centro), o.zoom);
        this.c = lienzo.getContext("2d", { alpha: false })!;
        const llega = () => { this.llegadas++; this.pinta(); };
        const almacen = (parte: Parte) => new Almacen((z, x, y) => o.url(parte, z, x, y), llega, () => { const a = o.afuera?.(); return a ? { antes: a.antes, trae: (z, x, y, senal) => a.trae(parte, z, x, y, senal) } : null; });
        this.calles = almacen("calles"); this.casas = almacen("casas");
        this.fondo = new Fondo(this.calles, this.casas, this.colores);
        this.nombres = new Nombres(this.calles, this.casas, this.colores, getComputedStyle(lienzo).fontFamily);
        this.gestos = new Gestos(this, lienzo, o, this.fin.signal);
        for (const a of o.contorno ?? []) {
            a.forEach(([lo, la], i) => { const [x, y] = proyecta(la, lo); if (i) this.adentro.lineTo(x - 0.3, y - 0.6); else this.adentro.moveTo(x - 0.3, y - 0.6); });
        }
        this.mide = new ResizeObserver(() => this.ajusta());
        this.mide.observe(lienzo);
        this.tema = new MutationObserver(() => this.releeColores());
        this.tema.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
        matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => this.releeColores(), { signal: this.fin.signal });
        // Con otra letra los nombres miden distinto: cuando llega la del sitio, se ubican de nuevo.
        document.fonts.load(this.nombres.regla.fuente("calle")).then(() => { if (this.fin.signal.aborted) return; this.nombres.olvida(); this.llegadas++; this.faltaban = true; this.pinta(); }, () => {});
        this.releeColores();
    }
    /** Se aceptaron o se dejaron de aceptar las calles de afuera. */
    otrasCalles(): void { this.calles.deNuevo(); this.casas.deNuevo(); this.llegadas++; this.faltaban = true; this.pinta(); }
    cierra(): void {
        this.fin.abort(); this.mide.disconnect(); this.tema.disconnect(); this.calles.cierra(); this.casas.cierra();
        cancelAnimationFrame(this.cuadro); cancelAnimationFrame(this.viaje); clearTimeout(this.reposo);
    }

    get capas(): readonly Pintura[] { return this.pinturas; }
    /** Lo que se dibuja encima. Los nombres le hacen lugar. */
    set capas(l: Pintura[]) { this.pinturas = l; this.llegadas++; }
    /** Cambia lo que va bajo las calles; sin argumento, vuelve a dibujar lo que ya había porque llegó otra parte. */
    rellena(r: Relleno | null = this.fondo.bajo): void { this.fondo.bajo = r; this.fondo.viejo = true; this.pinta(); }
    get zmin(): number { return this.zMinimo; }
    /** En qué esquina cae un punto, con las calles que ya bajaron: el punto no sale de aquí. `error`: metros que puede errar. Null si no es seguro. */
    esquina(la: number, lo: number, error?: number): Esquina | null { return esquina(la, lo, (x, y) => this.calles.ve(NIVEL_MAXIMO, x, y)?.d?.lineas, error); }

    /* Moverse */

    corre(dx: number, dy: number): void { const e = this.escala; this.x += dx / e; this.y += dy / e; this.mueve(); }
    /** Acerca de inmediato sobre un punto: lo que hacen dos dedos. */
    estira(d: number, px = this.w / 2, py = this.h / 2): void {
        const e0 = this.escala, ax = this.x + (px - this.w / 2) / e0, ay = this.y + (py - this.h / 2) / e0;
        this.z = entre(this.z + d, this.zmin, this.zmax);
        const e = this.escala;
        this.x = ax - (px - this.w / 2) / e; this.y = ay - (py - this.h / 2) / e;
        this.mueve();
    }
    /** Acerca frenando: botones, rueda y teclado. */
    acerca(d: number, px?: number, py?: number): void { this.para(); this.gestos.acerca(d, px, py); }
    private mueve(): void { this.acota(); this.movido = performance.now(); this.pinta(); }
    /** Detiene un viaje a medio camino. */
    para(): void { cancelAnimationFrame(this.viaje); this.viaje = 0; this.destino = null; }

    /** Va a un lugar; si queda lejos, se aleja por el camino para no perder de vista dónde está. */
    va(la: number, lo: number, z = this.z, alInstante = sinMovimiento()): void {
        this.para(); this.gestos.para();
        const [ax, y1] = proyecta(la, lo), x1 = cercaDe(ax, this.x), { x: x0, y: y0, z: z0 } = this, zf = entre(z, this.zmin, this.zmax);
        const pantallas = (Math.hypot(x1 - x0, y1 - y0) * 256 * 2 ** Math.min(z0, zf)) / (this.w || 1);
        if (alInstante || !this.w || pantallas > LEJISIMOS) { this.x = x1; this.y = y1; this.z = zf; this.mueve(); this.movido = 0; return; }
        this.destino = new Camara(x1, y1, zf, this.w, this.h); this.destino.acota();
        const baja = Math.min(3, Math.log2(1 + pantallas)), dura = entre(380 + 260 * baja, 380, 1300), t0 = performance.now();
        const paso = (t: number) => {
            const k = entre((t - t0) / dura, 0, 1), s = suave(k);
            this.x = x0 + (x1 - x0) * s; this.y = y0 + (y1 - y0) * s;
            this.z = entre(z0 + (zf - z0) * s - baja * Math.sin(Math.PI * s), this.zmin, this.zmax);
            this.mueve();
            if (k < 1) this.viaje = requestAnimationFrame(paso); else this.para();
        };
        this.viaje = requestAnimationFrame(paso);
    }

    /* El dibujo */

    pinta(): void { if (!this.cuadro && this.w && !this.fin.signal.aborted) this.cuadro = requestAnimationFrame(() => { this.cuadro = 0; this.dibuja(); }); }

    private ajusta(): void {
        const w = this.lienzo.clientWidth, h = this.lienzo.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
        if (!w || !h || (w === this.w && h === this.h && dpr === this.dpr)) return;
        // El centro del mundo no cambia al girar el teléfono o abrir el teclado.
        this.w = w; this.h = h; this.dpr = dpr;
        this.lienzo.width = Math.round(w * dpr); this.lienzo.height = Math.round(h * dpr);
        this.fondo.mide(w, h, dpr); this.nombres.mide(w, h);
        this.z = Math.max(this.z, this.zmin); this.acota();
        // El tamaño nuevo deja el canvas en blanco: se pinta en el mismo cuadro.
        cancelAnimationFrame(this.cuadro); this.cuadro = 0;
        this.dibuja();
    }
    private releeColores(): void {
        const s = getComputedStyle(this.lienzo);
        for (const k of TONOS) this.colores[k] = s.getPropertyValue(`--mp-${k}`).trim() || "#888";
        this.fondo.viejo = true; this.nombres.olvida(); this.movido = 0;
        this.pinta();
    }

    /** Pide lo que se ve, después el margen, y al final los edificios. Devuelve si falta algo de lo que se ve. */
    private pide(ahora: number): boolean {
        const m = this.destino ?? this, Z = nivelDe(m.z);
        // De paso por un nivel, al acercar, no se alcanza a mirar: no vale la pena bajarlo.
        if (Z !== this.nivel) { const primera = this.nivel < 0; this.nivel = Z; this.desde = primera || m !== this ? 0 : ahora; }
        if (ahora - this.desde < 100) return true;
        const sirve = new Set<string>(), sirven = new Set<string>(), k = (l: { z: number; x: number; y: number }) => `${l.z}/${l.x}/${l.y}`;
        let falta = false; this.ajena = this.sinCalles = false;
        for (const l of teselasDe(m, Z)) {
            const t = this.calles.pide(l.z, l.x, l.y);
            sirve.add(k(l)); falta ||= !t.d && !t.falla; this.ajena ||= t.ajena ?? false;
            // Si no se pudo, el mapa propio de más lejos.
            if (t.falla && Z > NIVEL_MUNDO) { this.sinCalles = true; const q = Z - NIVEL_MUNDO; this.calles.pide(NIVEL_MUNDO, l.x >> q, l.y >> q); sirve.add(`${NIVEL_MUNDO}/${l.x >> q}/${l.y >> q}`); }
        }
        const espera = falta;
        for (const l of teselasDe(m, Z, MARGEN)) { sirve.add(k(l)); if (!espera) this.calles.pide(l.z, l.x, l.y); }
        if (m.z >= CON_CASAS) for (const l of teselasDe(m, NIVEL_CASAS)) { sirven.add(k(l)); if (!espera) { const t = this.casas.pide(l.z, l.x, l.y); falta ||= !t.d && !t.falla; } }
        this.calles.corta(sirve); this.casas.corta(sirven);
        return falta;
    }

    private dibuja(): void {
        const { c, w, h, dpr, fondo, nombres } = this, ahora = performance.now(), resta = REPOSO - (ahora - this.movido), quieto = resta <= 0, falta = this.pide(ahora), hasta = ahora + (quieto ? CON_CALMA : AL_PASO);
        const queda = fondo.avanza(this, quieto, hasta), lejos = nombres.lejos(this), nuevas = this.escritas !== this.llegadas;
        // Los nombres: si cambió lo que hay, si se acaba lo cubierto, si el mapa ya está en otro nivel o si se detuvo.
        if (!nombres.ocupado && ((nuevas && (!falta || ahora - this.escrito > ENTRE_NOMBRES)) || lejos > 0.2 || nombres.sobra(this) < Math.min(w, h) * (lejos > IGUAL ? 0 : MARGEN * 0.3) || (quieto && (lejos > IGUAL || nombres.corto)))) {
            // Mientras falten teselas se ubican de cero: cómo quedan no depende de cuál llegó primero. Después, los que están no se mueven.
            nombres.empieza(this, this.pinturas.flatMap((p) => p.ocupa?.(this) ?? []), !this.faltaban, !quieto && lejos > IGUAL);
            this.escritas = this.llegadas; this.escrito = ahora; this.faltaban = falta;
        }
        nombres.avanza(Math.max(hasta, performance.now() + PARA_NOMBRES));
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (fondo.sobra(this) < 0) { c.fillStyle = this.colores.tierra; c.fillRect(0, 0, w, h); }
        fondo.pega(c, this);
        for (const p of this.pinturas) { c.save(); p.bajo?.(c, this); c.restore(); }
        const aparece = nombres.pinta(c, this, dpr);
        for (const p of this.pinturas) { c.save(); p.alto?.(c, this); c.restore(); }
        if (this.lienzo.matches(":focus-visible")) this.mira();
        const donde = `${this.x},${this.y},${this.z},${w},${h},${this.ajena},${this.sinCalles}`;
        if (donde !== this.avisado) { this.avisado = donde; this.o.alMover?.(this); }
        const espera = this.escritas !== this.llegadas || nombres.corto || nombres.lejos(this) > IGUAL;
        const antes = this.listo;
        this.listo = !falta && !queda && quieto && !espera && !nombres.ocupado && !aparece;
        if (this.listo && !antes) this.o.alListo?.(this);
        if (queda || nombres.ocupado || aparece) this.pinta();
        else if (!quieto || espera || ahora - this.desde < 100) { clearTimeout(this.reposo); this.reposo = window.setTimeout(() => this.pinta(), Math.max(16, quieto ? ENTRE_NOMBRES : resta)); }
    }
    /** Con el teclado se elige el centro: hay que ver cuál es. */
    private mira(): void {
        const { c, w, h } = this, x = Math.round(w / 2), y = Math.round(h / 2);
        for (const [color, grosor] of [[this.colores.tierra, 5], [this.colores.marca, 2]] as const) { c.strokeStyle = color; c.lineWidth = grosor; c.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { c.moveTo(x + a * 5, y + b * 5); c.lineTo(x + a * 15, y + b * 15); } c.stroke(); }
    }

    /* Para lo que se dibuja con los contornos de Chile */

    private readonly adentro = new Path2D();
    private alContorno(c: CanvasRenderingContext2D): void { const e = this.escala, x = cercaDe(0.3, this.x); c.translate(this.w / 2 - (this.x - x) * e, this.h / 2 - (this.y - 0.6) * e); c.scale(e, e); }
    /** Dibuja con las coordenadas de los contornos, y al salir deja el lienzo como estaba. */
    enMundo(c: CanvasRenderingContext2D, dibuja: () => void): void { c.save(); this.alContorno(c); dibuja(); c.restore(); }
    /** Lo que se dibuje después queda solo dentro de Chile. */
    recortaChile(c: CanvasRenderingContext2D): void { const t = c.getTransform(); this.alContorno(c); c.clip(this.adentro, "evenodd"); c.setTransform(t); }
    /** Dentro de `enMundo`. */
    llenaChile(c: CanvasRenderingContext2D, color: string): void { c.fillStyle = color; c.fill(this.adentro, "evenodd"); }
    tono(k: Tono): string { return this.colores[k]; }
}
