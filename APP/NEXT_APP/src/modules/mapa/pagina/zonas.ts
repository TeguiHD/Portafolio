/** Qué comunas tienen algo activo ahora, en cada indicador. Las que no, se apagan en el mapa. */
import type { ArchivoComunas, Comunas } from "../geo";
import type { Minuto } from "../tipos";
import type { Lienzo, Pintura } from "./lienzo";
import { proyecta } from "./lienzo";
import { cuando, desde, grados, hace, num, uno, type Datos, type Indicador } from "./filas";
import { lee } from "./malla";
import { mp25, type Centros } from "./pinturas";

/** Viento fuerza 6 de la escala de Beaufort. */
export const FUERZA_6 = 39;
export const CALOR = 30, HELADA = 0, LLUEVE = 0.2, SISMO = 4;

export interface Zona { comuna: number; n: string; la: number; lo: number; /** De 0 a 1, frente a la mayor. */ peso: number; dice: string; /** Personas cerca de lo que pasa: a 5 km de un foco, a 50 km de un epicentro. */ g?: number | null }
export interface Zonas { /** De la mayor a la menor. */ lista: Zona[]; /** Lo que se cuenta como activo, para escribirlo. */ regla: string }

/** Null si falta el dato: sin dato no se enciende ni se apaga nada. */
export function zonasDe(id: Indicador, d: Datos, c: Comunas, centros: Centros, ahora: Minuto, norma: number): Zonas | null {
    const junta = new Map<number, { v: number; dice: string; la: number; lo: number; g?: number | null }>();
    const pon = (k: number | undefined, v: number, dice: string, la?: number, lo?: number, g?: number | null) => {
        const centro = k === undefined ? undefined : centros.get(k), ya = k === undefined ? undefined : junta.get(k);
        if (k !== undefined && centro && (!ya || v > ya.v)) junta.set(k, { v, dice, la: la ?? centro.la, lo: lo ?? centro.lo, g });
    };
    /** El pronóstico se lee en la localidad principal de cada comuna: importa lo que pasa donde vive la gente. */
    const porCentro = (f: (la: number, lo: number, k: number) => void) => { for (const [k, x] of centros) f(x.la, x.lo, k); };
    let regla = "";
    switch (id) {
        case "fuego": {
            if (!d.hoy) return null;
            regla = "Con focos de calor en 24 horas";
            const l = new Map<number, { f: number; u: number; la: number; lo: number; g: number | null }>();
            for (const x of d.hoy.lugares) for (const [la, lo, t] of x.p) { const k = c.de(la, lo, 2)?.c; if (k === undefined) continue; const y = l.get(k); if (y) { y.f++; y.g = Math.max(y.g ?? -1, x.g ?? -1); if (t > y.u) Object.assign(y, { u: t, la, lo }); } else l.set(k, { f: 1, u: t, la, lo, g: x.g ?? -1 }); }
            for (const [k, x] of l) pon(k, x.f, `${num(x.f)} ${x.f === 1 ? "foco" : "focos"}, ${cuando(x.u, ahora)}`, x.la, x.lo, x.g === null || x.g < 0 ? null : x.g);
            break;
        }
        case "viento": {
            const v = d.viento;
            if (!v) return null;
            regla = `Con ${FUERZA_6} km/h o más`;
            porCentro((la, lo, k) => { const e = lee(v, la, lo, 0), n = lee(v, la, lo, 1); if (e === null || n === null) return; const s = Math.hypot(e, n); if (s >= FUERZA_6) pon(k, s, `${Math.round(s)} km/h ${desde((Math.atan2(e, n) * 180) / Math.PI)}`); });
            break;
        }
        case "temperatura": {
            const v = d.temperatura;
            if (!v) return null;
            regla = `Con ${CALOR}° o más, o bajo cero`;
            porCentro((la, lo, k) => { const t = lee(v, la, lo); if (t !== null && (t >= CALOR || t < HELADA)) pon(k, t < HELADA ? -t : t - CALOR + 1, grados(t)); });
            break;
        }
        case "lluvia": {
            const v = d.lluvia;
            if (!v) return null;
            regla = "Con lluvia";
            porCentro((la, lo, k) => { const x = lee(v, la, lo); if (x !== null && x >= LLUEVE) pon(k, x, `${uno(x)} mm`); });
            break;
        }
        case "aire":
            if (!d.aire) return null;
            regla = "Con una estación sobre la norma";
            for (const e of d.aire.estaciones) { const m = mp25(e); if (m && m.x > norma) pon(c.de(e.la, e.lo, 2)?.c, m.x, `${Math.round(m.x)} µg/m³`, e.la, e.lo); }
            break;
        case "luz":
            if (!d.luz) return null;
            regla = "Con clientes sin luz";
            for (const [k, n] of d.luz.comunas) pon(k, n, `${num(n)} ${n === 1 ? "cliente" : "clientes"}`);
            break;
        // Lo que se mide en una pista no describe la comuna entera.
        case "aeropuertos": return null;
        case "rios":
            if (!d.rios) return null;
            regla = "Con una estación en alerta";
            for (const r of d.rios.alertas) pon(c.de(r.la, r.lo, 2)?.c, r.nivel, `Alerta ${["azul", "amarilla", "roja"][r.nivel - 1]}`, r.la, r.lo);
            break;
        case "sismos":
            if (!d.sismos) return null;
            regla = "Con un sismo de 4 o más en 7 días";
            // Los que ocurren mar adentro no son de ninguna comuna: siguen en el mapa como círculo.
            for (const s of d.sismos.sismos) if (s.m >= SISMO) pon(c.de(s.la, s.lo)?.c, s.m, `${uno(s.m)} ${hace(s.t, ahora)}`, s.la, s.lo, s.g);
            break;
    }
    const lista = [...junta].map(([comuna, x]) => ({ comuna, n: centros.get(comuna)!.n, ...x })).sort((a, b) => b.v - a.v || (a.n < b.n ? -1 : 1)), tope = lista[0]?.v || 1;
    return { regla, lista: lista.map(({ v, ...x }) => ({ ...x, peso: Math.sqrt(Math.max(0, v) / tope) })) };
}

/** Los límites de cada comuna como figuras del mapa. Se arman recién al usarlas y quedan guardadas. */
export class Formas {
    private readonly arcos: [number, number][][] = [];
    private readonly por: Map<number, number[][]>;
    private readonly hechas = new Map<number, Path2D>();
    constructor(private readonly f: ArchivoComunas) {
        this.por = new Map(f.comunas.map((c) => [c.c, c.a]));
    }
    /** Un arco se proyecta la primera vez que se dibuja: al abrir se pintan unas pocas comunas, no las 346. */
    private arco(j: number): [number, number][] {
        return this.arcos[j] ??= (() => {
            const p = this.f.arcos[j]!, v: [number, number][] = []; let x = 0, y = 0;
            for (let i = 0; i < p.length; i += 2) { x += p[i]!; y += p[i + 1]!; const [px, py] = proyecta(y / this.f.escala, x / this.f.escala); v.push([px - 0.3, py - 0.6]); }
            return v;
        })();
    }
    de(codigo: number): Path2D {
        let p = this.hechas.get(codigo);
        if (p) return p;
        p = new Path2D();
        for (const anillo of this.por.get(codigo) ?? []) {
            let primero = true;
            // Un índice negativo es el mismo arco recorrido al revés.
            for (const i of anillo) { const a = i < 0 ? this.arco(~i).toReversed() : this.arco(i); for (const [x, y] of a) { if (primero) { p.moveTo(x, y); primero = false; } else p.lineTo(x, y); } }
            p.closePath();
        }
        this.hechas.set(codigo, p);
        return p;
    }
}

/** Enciende las comunas activas y apaga las demás. `relleno`: cuánto color lleva la mayor; cero si encima o debajo hay otra cosa que ya da la medida. */
export function pintaZonas<Z extends Zona>(zonas: { lista: Z[] }, formas: Formas, color: (z: Z) => Parameters<Lienzo["tono"]>[0], relleno: number, /** Apagar lo demás taparía el fondo elegido. */ apaga = true): Pintura {
    const figuras = zonas.lista.map((z) => ({ z, p: formas.de(z.comuna), t: color(z) })), resto = new Path2D();
    resto.rect(-0.3, -0.6, 1, 1);
    for (const { p } of figuras) resto.addPath(p);
    return {
        bajo(c, m) {
            // De cerca todo queda dentro de una sola comuna: un color parejo no dice nada y tapa las calles.
            const fuerza = Math.max(0, Math.min(1, (12.5 - m.z) / 1.5));
            if (!fuerza) return;
            m.enMundo(c, () => {
                if (apaga) { c.save(); c.clip(resto, "evenodd"); c.globalAlpha = 0.6 * fuerza; m.llenaChile(c, m.tono("velo")); c.restore(); }
                c.lineJoin = "round"; c.lineWidth = 1.2 / m.escala;
                for (const { z, p, t } of figuras) {
                    c.fillStyle = c.strokeStyle = m.tono(t);
                    if (relleno) { c.globalAlpha = fuerza * relleno * (0.3 + 0.7 * z.peso); c.fill(p, "evenodd"); }
                    c.globalAlpha = 0.6 * fuerza; c.stroke(p);
                }
            });
        },
    };
}
