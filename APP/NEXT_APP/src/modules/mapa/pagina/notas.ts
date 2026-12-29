/**
 * Los nombres y las cifras sobre el mapa. Chile es largo y tiene el mar al lado: de lejos, cada cosa se escribe en el Pacífico, a su altura, con una
 * línea hasta su punto. De cerca y en el resto del mundo, junto al punto. Los dibuja el canvas: con botones encima no se podría arrastrar el mapa.
 */
import type { Minuto } from "../tipos";
import { dibuja, GLIFOS, type Glifo } from "./glifos";
import type { Caja, Lienzo, Pintura } from "./lienzo";
import type { Contorno } from "./malla";
import { acomoda, junto } from "./margen";
import type { Marca } from "./marcas";

/** La costa más al oeste entre dos latitudes, sin contar las islas de mar adentro. */
export function costaDe(contorno: Contorno): (norte: number, sur: number) => number {
    const PASO = 0.5, por = new Map<number, number>();
    for (const anillo of contorno) for (const [lo, la] of anillo as readonly (readonly [number, number])[]) { if (lo < -77) continue; const k = Math.floor(la / PASO); por.set(k, Math.min(por.get(k) ?? 0, lo)); }
    return (norte, sur) => { let o = 0; for (let k = Math.floor(sur / PASO); k <= Math.floor(norte / PASO); k++) o = Math.min(o, por.get(k) ?? 0); return o; };
}

interface Puesta { x: Marca; caja: Caja; px: number; py: number; /** Escrita en el mar: lleva dibujo y línea. */ mar: boolean; n: string; av: number }
/** Más cerca que esto el mar ya no alcanza para todos. */
const DE_CERCA = 7.8;
/** Los de acercar y alejar, arriba a la derecha: debajo no se lee nada. */
const BOTONES = (w: number): Caja => [w - 60, 0, w, 104];

export class Notas implements Pintura {
    /** La que está bajo el cursor. */
    sobre: string | null = null;
    /** Lo que se eligió lleva un aro: su nombre va por fuera y ningún otro lo pisa. */
    elegida: { la: number; lo: number } | null = null;
    private puestas: Puesta[] = [];
    private clave = "";
    private readonly anchos = new Map<string, number>();

    constructor(readonly marcas: readonly Marca[], private readonly ahora: Minuto, private readonly costa: ReturnType<typeof costaDe> | null, /** Los puntos ya los dibuja otra capa. */ private readonly soloNombres = false) {}

    private mide(c: CanvasRenderingContext2D, fuente: string, t: string): number { const k = `${fuente}|${t}`; let a = this.anchos.get(k); if (a === undefined) { c.font = fuente; a = c.measureText(t).width; this.anchos.set(k, a); } return a; }
    private letra(m: Lienzo) { const f = (this.familia ||= getComputedStyle(m.lienzo).fontFamily), t = m.w < 600 ? 13 : 14.5; return { n: `600 ${t}px ${f}`, v: `800 ${t}px ${f}`, t, sep: m.w < 600 ? 19 : 23 }; }
    private familia = "";

    private pon(m: Lienzo): Puesta[] {
        const clave = `${m.x},${m.y},${m.z},${m.w},${m.h},${this.elegida?.la},${this.elegida?.lo}`;
        if (clave === this.clave) return this.puestas;
        this.clave = clave;
        const c = m.lienzo.getContext("2d")!, { n, v, t, sep } = this.letra(m), arriba = 14, abajo = m.h - 34;
        const l = this.marcas.map((x) => { const [px, py] = m.aPantalla(x.la, x.lo); return { x, px, py }; }).filter(({ px, py }) => px > -20 && py > 0 && px < m.w && py < m.h), medidas = (x: Marca) => ({ an: x.n ? this.mide(c, n, x.n) : 0, av: x.v ? this.mide(c, v, x.v) : 0 });
        if (this.costa && m.z < DE_CERCA) {
            const [norte] = m.aMundo(0, 0), [sur] = m.aMundo(0, m.h), cerca = l.filter(({ x }) => x.lo > -77.5), col = Math.min(m.aPantalla((norte + sur) / 2, this.costa(norte, sur))[0], ...cerca.map(({ x, px }) => px - Math.min(x.r, 14))) - 22;
            if (col >= 130) {
                const y = acomoda(cerca.map(({ x, py }) => ({ y: py, p: x.p })), sep, arriba, abajo, m.w < 600 ? 56 : 76);
                return (this.puestas = cerca.flatMap(({ x, px, py }, i): Puesta[] => {
                    const alto = y[i]; if (alto === null || alto === undefined) return [];
                    const { av } = medidas(x), cabe = col - t - 8 - av - 16; let s = x.n;
                    while (s.length > 4 && this.mide(c, n, s) > cabe) s = `${s.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
                    return [{ x, px, py, mar: true, n: s, av, caja: [col - t - 8 - av - 7 - this.mide(c, n, s), alto - sep / 2, col + 6, alto + sep / 2] }];
                }));
            }
        }
        // De cerca cabe todo menos lo que se pisa. Con más de estos, ordenar cajas frenaría el mapa.
        const aro = this.elegida && m.aPantalla(this.elegida.la, this.elegida.lo), esta = (x: Marca) => this.elegida?.la === x.la && this.elegida.lo === x.lo;
        // El nombre de la ciudad ya está en el mapa: diez veces «Calama» alrededor de Calama no dicen nada. Basta la cifra.
        const vistas = l.toSorted((a, b) => b.x.p - a.x.p).slice(0, 80), dichos = new Set<string>(), otra = new Set<Marca>();
        // Dos aeropuertos de Madrid: el nombre va una vez, y del segundo solo la cifra.
        for (const { x } of vistas) { const k = `${x.de}|${x.n}`; if (x.v && dichos.has(k)) otra.add(x); dichos.add(k); }
        const nombre = (x: Marca) => (otra.has(x) || (m.z >= DE_CERCA && x.v && (x.de === "sismos" || x.de === "fuego")) ? "" : x.n), ancho = (x: Marca) => { const { an, av } = medidas({ ...x, n: nombre(x) }); return an + av + (an && av ? 6 : 0); };
        const cajas = junto(vistas.map(({ x, px, py }) => ({ x: px, y: py, r: esta(x) ? 13 : Math.min(x.r, 16), ancho: ancho(x), p: esta(x) ? Infinity : x.p })), t + 6, m.w, abajo, [BOTONES(m.w), ...(aro ? [[aro[0] - 12, aro[1] - 12, aro[0] + 12, aro[1] + 12] as Caja] : [])]);
        return (this.puestas = vistas.flatMap(({ x, px, py }, i): Puesta[] => { const caja = cajas[i]; return caja ? [{ x, px, py, mar: false, n: nombre(x), av: medidas(x).av, caja }] : []; }));
    }

    ocupa(m: Lienzo): Caja[] { return this.pon(m).flatMap(({ caja: [a, b, c, d], px, py }): Caja[] => [[a - 4, b, c + 4, d], [px - 8, py - 8, px + 8, py + 8]]); }

    alto(c: CanvasRenderingContext2D, m: Lienzo): void {
        // Lo que queda detrás de los nombres, como el aeropuerto de Juan Fernández, va solo en la lista.
        const l = this.pon(m), tapa = l.some((q) => q.mar) ? { o: Math.min(...l.map((q) => q.caja[0])), e: l[0]!.caja[2] } : null, { n, v, t } = this.letra(m), k = m.colores;
        // El rombo y la señal de no pasar los dibuja su propia capa.
        const puntos = this.soloNombres ? [] : this.marcas.flatMap((x) => {
            if (x.de === "graves" || x.de === "cortes") return [];
            const [px, py] = m.aPantalla(x.la, x.lo);
            return px < -20 || py < -20 || px > m.w + 20 || py > m.h + 20 || (tapa && px > tapa.o - 8 && px < tapa.e + 8) ? [] : [{ x, px, py }];
        });
        // Con mil estaciones a la vista el punto va más chico: si no, son una sola mancha. Al acercar el mapa quedan menos y vuelve a su tamaño.
        const chico = puntos.length > 400 ? 0.45 : puntos.length > 150 ? 0.7 : 1;
        for (const { x, px, py } of puntos) {
            c.beginPath(); c.arc(px, py, (x.hueca ? 4 : 4.5) * chico, 0, Math.PI * 2);
            c.fillStyle = x.hueca ? k.tierra : k[x.tono]; c.fill(); c.lineWidth = (x.hueca ? 2 : 1.5) * chico; c.strokeStyle = x.hueca ? k[x.tono] : k.tierra; c.stroke();
        }
        c.textBaseline = "middle"; c.textAlign = "left"; c.lineJoin = "round";
        for (const { x, caja, px, py, mar, n: nombre, av } of l) {
            const y = (caja[1] + caja[3]) / 2, elegida = this.sobre === x.id;
            if (mar) {
                const col = caja[2] - 6, a = Math.atan2(py - y, px - (col + 16)), r = Math.min(x.r, 14) + 2;
                c.globalAlpha = elegida ? 1 : 0.5; c.lineWidth = elegida ? 1.8 : 1; c.strokeStyle = k.nombre; c.beginPath(); c.moveTo(col + 6, y); c.lineTo(col + 16, y);
                if (Math.hypot(px - col - 16, py - y) > r) c.lineTo(px - r * Math.cos(a), py - r * Math.sin(a));
                c.stroke(); c.globalAlpha = 1;
                if (x.de in GLIFOS) dibuja(c, x.de as Glifo, col - t / 2, y, t + 1, k[x.tono]);
            }
            const x1 = mar ? caja[2] - 6 - t - 8 : caja[2], xv = x1 - av;
            c.lineWidth = 3.5; c.strokeStyle = mar ? k.mar : k.tierra; c.fillStyle = k.nombre;
            for (const [s, f, donde] of [[nombre, n, caja[0]], [x.v, v, xv]] as const) { if (!s) continue; c.font = f; c.strokeText(s, donde, y + 0.5); c.fillText(s, donde, y + 0.5); }
            if (elegida) { c.lineWidth = 1.5; c.strokeStyle = k.nombre; c.beginPath(); c.moveTo(caja[0], y + t * 0.66); c.lineTo(x1, y + t * 0.66); c.stroke(); }
        }
    }

    /** Lo que quedó escrito, para que lata lo recién ocurrido. */
    escritas(m: Lienzo): Marca[] { return this.pon(m).map(({ x }) => x); }

    /** Lo que hay bajo el dedo: su nombre o su punto. */
    en(m: Lienzo, x: number, y: number): Marca | null {
        for (const { x: q, caja } of this.pon(m)) if (x >= caja[0] - 4 && x <= caja[2] + 4 && y >= caja[1] && y <= caja[3]) return q;
        let mejor: Marca | null = null, d = 20;
        for (const q of this.marcas) { const [a, b] = m.aPantalla(q.la, q.lo), e = Math.hypot(a - x, b - y); if (e < d) { d = e; mejor = q; } }
        return mejor;
    }
}
