/** Los nombres a la vista: dónde quedó cada uno, y estamparlos en cada cuadro siguiendo al mapa. */
import { sinMovimiento } from "@/lib/movimiento";
import { Camara, cercaDe, teselasDe } from "../mercator";
import { NIVEL_CASAS } from "../niveles";
import { colocando, type Marco, type Puesto } from "../rotulos";
import type { Almacen } from "./almacen";
import { LADO } from "./calles";
import { CON_CASAS, IGUAL, MARGEN, nivelDe, type Colores } from "./fondo";
import { LETRAS, pedidosDe, Regla, type Puesta } from "./letras";
import { Sellos } from "./sellos";

/** Milisegundos que demora un nombre en aparecer. */
const APARECE = 140;
interface Visto extends Puesto { desde: number }

export class Nombres {
    puestos: Visto[] = [];
    readonly regla: Regla; private readonly sellos: Sellos;
    /** Dónde estaba el mapa al ubicarlos, con el ancho y el alto de lo que se cubrió. */
    private f: Camara | null = null;
    private obra: Generator<void> | null = null;
    /** Se cubrió solo lo que se ve, sin margen: el mapa se estaba acercando. */
    corto = false;
    /** Sin aparecer de a poco. Se mira al ubicarlos: preguntarlo en cada cuadro creaba un objeto del navegador cada vez. */
    private deUna = false;

    constructor(private readonly calles: Almacen, private readonly casas: Almacen, col: Colores, familia: string) {
        this.regla = new Regla(document.createElement("canvas").getContext("2d")!, familia);
        this.sellos = new Sellos(this.regla, col);
    }
    /** Cambiaron los colores o la letra: los sellos se hacen de nuevo. */
    olvida(): void { this.sellos.olvida(); this.regla.olvida(); }
    /** Cambió el tamaño de la pantalla. */
    mide(w: number, h: number): void { this.sellos.mide(w, h); this.f = null; this.obra = null; this.puestos = []; }
    get ocupado(): boolean { return this.obra !== null; }
    /** Cuántos niveles se ha movido el mapa desde que se ubicaron. */
    lejos(m: Camara): number { return this.f ? Math.abs(m.z - this.f.z) : 9; }
    /** Cuántos píxeles faltan para que se acabe lo cubierto. */
    sobra(m: Camara): number { const f = this.f; if (!f) return -1; const k = 2 ** (m.z - f.z), E = m.escala; return Math.min((f.w * k - m.w) / 2 - Math.abs(cercaDe(f.x, m.x) - m.x) * E, (f.h * k - m.h) / 2 - Math.abs(f.y - m.y) * E); }

    /** Empieza a ubicarlos para donde está el mapa ahora. `tapado` viene en píxeles de la pantalla; con `sigue`, los de antes no saltan. */
    empieza(m: Camara, tapado: readonly Marco[], sigue: boolean, corto: boolean): void {
        const orilla = corto ? 0.08 : MARGEN, f = new Camara(m.x, m.y, m.z, m.w * (1 + 2 * orilla), m.h * (1 + 2 * orilla));
        this.obra = this.ubica(f, m.w * orilla, m.h * orilla, tapado, sigue, corto);
    }
    avanza(hasta: number): void { while (this.obra && performance.now() < hasta) if (this.obra.next().done) this.obra = null; }

    private *ubica(f: Camara, mx: number, my: number, tapado: readonly Marco[], sigue: boolean, corto: boolean): Generator<void> {
        const E = f.escala, a = this.f, area: Marco = [0, 0, f.w, f.h], previos: Visto[] = [], firmes = a !== null && Math.abs(a.z - f.z) <= IGUAL;
        const de = (almacen: Almacen, nivel: number): Puesta[] => teselasDe(f, nivel).flatMap((l) => { const d = almacen.ve(l.z, l.x, l.y)?.d, lado = E / 2 ** l.z; return d ? [{ d, s: lado / LADO, x: l.X * lado - f.x * E + f.w / 2, y: l.y * lado - f.y * E + f.h / 2 }] : []; });
        /** Donde no hay calles, los pueblos y ciudades de la tesela de más lejos. */
        const lejanas = teselasDe(f, nivelDe(f.z)).flatMap((l): Puesta[] => {
            if (!this.calles.ve(l.z, l.x, l.y)?.falla) return [];
            for (let q = 1; q <= l.z; q++) {
                const d = this.calles.ve(l.z - q, l.x >> q, l.y >> q)?.d, lado = E / 2 ** l.z, x = l.X * lado - f.x * E + f.w / 2, y = l.y * lado - f.y * E + f.h / 2;
                if (d) return [{ d, s: (lado * 2 ** q) / LADO, x: x - (l.X - ((l.X >> q) << q)) * lado, y: y - (l.y - ((l.y >> q) << q)) * lado, solo: [x, y, x + lado, y + lado] }];
            }
            return [];
        });
        const pedidos = pedidosDe([...de(this.calles, nivelDe(f.z)), ...lejanas], f.z >= CON_CASAS ? de(this.casas, NIVEL_CASAS) : [], f.z, area);
        yield;
        if (a && Math.abs(a.z - f.z) < 0.6) {
            const k = 2 ** (f.z - a.z), dx = (cercaDe(a.x, f.x) - f.x) * E + f.w / 2 - (a.w / 2) * k, dy = (a.y - f.y) * E + f.h / 2 - (a.h / 2) * k;
            for (const p of this.puestos) {
                const ax = p.dx ?? 0, ay = p.dy ?? 0, x = (p.x - ax) * k + dx + ax, y = (p.y - ay) * k + dy + ay;
                previos.push({ ...p, x, y, ...(p.letras && { letras: p.letras.map((q) => ({ ...q, x: q.x - p.x + x, y: q.y - p.y + y })) }) });
            }
        }
        const l = yield* colocando({ pedidos, medidas: this.regla, estilos: LETRAS, area, vista: [mx, my, f.w - mx, f.h - my], tapado: tapado.map(([x0, y0, x1, y1]): Marco => [x0 + mx, y0 + my, x1 + mx, y1 + my]), previos: sigue ? previos : [], firmes });
        // El que ya se veía por ahí cerca no vuelve a aparecer.
        const antes = new Map<string, Visto[]>(), ahora = performance.now(), clave = (p: Puesto) => (p.icono === undefined ? `${p.e}\u0001${p.t}` : `${p.icono}`);
        for (const p of previos) { const v = antes.get(clave(p)); if (v) v.push(p); else antes.set(clave(p), [p]); }
        this.puestos = l.map((p) => ({ ...p, desde: antes.get(clave(p))?.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 14)?.desde ?? ahora }));
        this.f = f; this.corto = corto; this.deUna = sinMovimiento();
    }

    /** Verdadero si alguno todavía está apareciendo. */
    pinta(c: CanvasRenderingContext2D, m: Camara, dpr: number): boolean {
        const f = this.f;
        if (!f) return false;
        const k = 2 ** (m.z - f.z), E = m.escala, ahora = performance.now(), entero = (v: number) => (Math.abs(m.z - f.z) <= IGUAL ? Math.round(v * dpr) / dpr : v);
        const ox = entero((cercaDe(f.x, m.x) - m.x) * E + m.w / 2 - (f.w / 2) * k), oy = entero((f.y - m.y) * E + m.h / 2 - (f.h / 2) * k);
        let faltan = false;
        const aLaVista: [Visto, number, number][] = [];
        for (const p of this.puestos) {
            const dx = p.dx ?? 0, dy = p.dy ?? 0, x = ox + (p.x - dx) * k + dx, y = oy + (p.y - dy) * k + dy, r = p.ancho / 2 + 12;
            if (x >= -r && y >= -r && x <= m.w + r && y <= m.h + r) aLaVista.push([p, x, y]);
        }
        this.sellos.cuadro();
        for (const [p] of aLaVista) this.sellos.escribe(p, dpr);
        c.save();
        for (const [p, x, y] of aLaVista) {
            const visto = this.deUna ? 1 : (ahora - p.desde) / APARECE;
            if (visto < 1) faltan = true;
            c.globalAlpha = Math.max(0, Math.min(1, visto));
            // El que no alcanzó a escribirse empieza a aparecer en el cuadro siguiente.
            if (!this.sellos.pon(c, p, x, y, dpr)) { faltan = true; p.desde = ahora; }
        }
        c.restore();
        return faltan;
    }
}
