/**
 * Los focos de calor del mundo sobre el mapa. Son decenas de miles: de lejos se ven en celdas y de cerca uno por uno, y se baja solo el pedazo que
 * está a la vista. Mientras llega el detalle se dibuja lo de más lejos: un mapa en blanco parecería un lugar sin fuego.
 */
import { celdas, cuadrosDe, nivelDe, NIVELES, sueltos, type Celdas, type Sueltos } from "../../planeta/cuadros";
import type { Minuto } from "../../tipos";
import type { Lienzo, Pintura } from "../lienzo";
import { RECIENTE } from "../pinturas";
import { copias } from "./pinturas";

/** Lo que se necesita para dibujar uno: su lugar, hace cuántos minutos se vio y cuántos son. */
interface Foco { la: number; lo: number; min: number; n: number }
type Trae = (cuadro: string, signal: AbortSignal) => Promise<Celdas | Sueltos>;
/** Sin moverse por este rato, se pide lo que falta. De paso no se pide nada. */
const REPOSO = 120;
const MAXIMO = 80;
/** Lo que no bajó se vuelve a pedir solo. */
const OTRA_VEZ = 20_000;

export class FocosMundo {
    private readonly guardados = new Map<string, Foco[] | null | "pidiendo">();
    private readonly fin = new AbortController();
    private reloj: ReturnType<typeof setTimeout> | undefined;
    private vacios: ((cuadro: string) => boolean) | null = null;
    /** Los que no bajaron la última vez que se pidieron, y si ya se dijo. */
    private readonly fallidos = new Set<string>();
    private falta = false;
    private readonly trae: Trae; private readonly hecho: Minuto; private readonly ahora: () => Minuto; private readonly alLlegar: () => void; private readonly alFaltar: (falta: boolean) => void; private readonly otraVez: number;

    constructor(trae: Trae, hecho: Minuto, ahora: () => Minuto, alLlegar: () => void, alFaltar: (falta: boolean) => void, otraVez = OTRA_VEZ) { this.trae = trae; this.hecho = hecho; this.ahora = ahora; this.alLlegar = alLlegar; this.alFaltar = alFaltar; this.otraVez = otraVez; }
    cierra(): void { this.fin.abort(); clearTimeout(this.reloj); }

    /** Los cuadros que toca lo que se ve. La cámara cuenta desde 256 píxeles por vuelta y los niveles, desde 512. */
    private vista(m: Lienzo): { nivel: number; cuadros: string[] } {
        const nivel = nivelDe(m.z - 1), [n, o] = m.aMundo(0, 0), [s, e] = m.aMundo(m.w, m.h), todo = m.w >= m.escala;
        return { nivel, cuadros: cuadrosDe(nivel, todo ? [-180, s, 179.999, n] : [o, s, e, n]).map((c) => `${nivel}-${c}`) };
    }
    private abre(k: string, d: Celdas | Sueltos): Foco[] {
        const nivel = Number(k[0]), cuadro = k.slice(2), atraso = this.ahora() - this.hecho;
        if (NIVELES[nivel]!.paso) return Array.from(celdas(nivel, cuadro, d as Celdas), (c) => ({ la: c.la, lo: c.lo, min: c.min + atraso, n: c.n }));
        // Los de confianza baja no se muestran: de día suelen ser el reflejo del sol.
        return Array.from(sueltos(nivel, cuadro, d as Sueltos)).filter((f) => f.q !== 1).map((f) => ({ la: f.la, lo: f.lo, min: this.ahora() - f.t, n: 1 }));
    }
    private pide(k: string): void {
        this.guardados.set(k, "pidiendo");
        this.trae(k, this.fin.signal).then((d) => {
            const l = this.abre(k, d);
            this.guardados.set(k, l); this.fallidos.delete(k);
            if (k === "0-0-0") this.vacios = sinFocos(l);
            // Se suelta lo más antiguo, menos el mundo entero: es lo que se muestra mientras llega lo demás.
            for (const viejo of this.guardados.keys()) { if (this.guardados.size <= MAXIMO) break; if (viejo !== "0-0-0" && viejo !== k) this.guardados.delete(viejo); }
            this.alLlegar();
        }, () => {
            if (this.fin.signal.aborted) return;
            this.guardados.set(k, null); this.fallidos.add(k); this.alLlegar();
            setTimeout(() => { if (!this.fin.signal.aborted) { this.guardados.delete(k); this.alLlegar(); } }, this.otraVez);
        });
    }
    /** Lo que hay para dibujar ahora, y en qué nivel. Deja pedido lo que falta. */
    private hay(m: Lienzo): { nivel: number; focos: Foco[] } {
        const { nivel, cuadros } = this.vista(m), van = this.vacios ? cuadros.filter((k) => !this.vacios!(k)) : ["0-0-0"], faltan = van.filter((k) => !this.guardados.has(k));
        if (faltan.length) {
            clearTimeout(this.reloj);
            this.reloj = setTimeout(() => { for (const k of faltan) if (!this.guardados.has(k)) this.pide(k); }, this.vacios ? REPOSO : 0);
        }
        const falta = van.some((k) => this.fallidos.has(k));
        if (falta !== this.falta) this.alFaltar(this.falta = falta);
        const listos = van.map((k) => this.guardados.get(k)).filter((x): x is Foco[] => Array.isArray(x));
        if (this.vacios && listos.length === van.length) return { nivel, focos: listos.flat() };
        const mundo = this.guardados.get("0-0-0");
        return { nivel: 0, focos: Array.isArray(mundo) ? mundo : [] };
    }
    readonly pintura: Pintura = {
        alto: (c, m) => {
            const { nivel, focos } = this.hay(m), { paso } = NIVELES[nivel]!, ladoCelda = (paso / 360) * m.escala;
            // Primero los viejos: el fuego de ahora queda encima.
            for (const vivo of [false, true]) {
                c.fillStyle = vivo ? m.colores.fuego : m.colores.brasa;
                for (const f of focos) {
                    if ((f.min <= RECIENTE) !== vivo) continue;
                    // De cerca, los 375 metros que mide el satélite; de lejos, la celda, más llena mientras más focos tiene.
                    const r = paso ? Math.max(1.3, Math.min(9, (ladoCelda / 2) * Math.min(1, 0.55 + f.n / 40))) : Math.max(3.5, ((0.1875 / 40075) * m.escala) / Math.cos((f.la * Math.PI) / 180));
                    c.globalAlpha = paso ? Math.min(0.95, 0.5 + f.n / 30) : 0.8;
                    copias(m, f.la, f.lo, r, (x, y) => c.fillRect(x - r, y - r, 2 * r, 2 * r));
                }
            }
        },
    };
}

/** Con las celdas del mundo se sabe qué cuadros no tienen nada, y esos no se piden. */
function sinFocos(mundo: readonly Foco[]): (cuadro: string) => boolean {
    const con = new Set<string>();
    for (const f of mundo) NIVELES.forEach(({ lado }, nivel) => con.add(lado === 360 ? "0-0-0" : `${nivel}-${Math.floor((f.la + 90) / lado)}-${Math.floor((f.lo + 180) / lado)}`));
    return (k) => !con.has(k);
}
