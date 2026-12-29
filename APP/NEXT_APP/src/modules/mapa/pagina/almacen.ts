/** Las teselas de una parte del mapa: se bajan una vez, se guardan mientras quepan y se dejan de bajar si ya nadie las mira. */
import { abreGz } from "@/lib/abrir-gz";
import { prepara, type Dibujo } from "./calles";

export interface Tesela {
    readonly z: number; readonly x: number; readonly y: number;
    /** Sin dibujo ni falla: viene en camino. Con falla se agranda la de más lejos, nunca se dibuja como si ahí no hubiera nada. */
    d?: Dibujo; falla?: boolean;
    /** No sale de los archivos propios: hay que nombrar a quien la entrega. */
    ajena?: boolean;
    readonly corte: AbortController;
}
/** Puntos guardados entre todas: unos 25 MB de caminos. */
const MAX_PUNTAS = 450_000, ESPERA = 10_000;

/** Quien entrega las teselas que este sitio no tiene. `antes`: ahí nunca las tiene, así que se piden de una vez. */
export interface Otro { antes: (z: number, x: number, y: number) => boolean; trae: (z: number, x: number, y: number, senal: AbortSignal) => Promise<Uint8Array> }

export class Almacen {
    private readonly t = new Map<string, Tesela>();
    /** Las que se están mirando, y su margen. */
    private aLaVista: ReadonlySet<string> = new Set();
    private puntas = 0;
    private cerrado = false;
    constructor(private readonly url: (z: number, x: number, y: number) => string, private readonly avisa: (t: Tesela) => void, private readonly otro: () => Otro | null = () => null) {}

    /** La que ya está, sin pedir nada. */
    ve(z: number, x: number, y: number): Tesela | undefined { return this.t.get(`${z}/${x}/${y}`); }
    pide(z: number, x: number, y: number): Tesela {
        const k = `${z}/${x}/${y}`, ya = this.t.get(k);
        if (ya) { this.t.delete(k); this.t.set(k, ya); return ya; }
        const t: Tesela = { z, x, y, corte: new AbortController() };
        this.t.set(k, t);
        this.baja(t).then((b) => {
            if (t.corte.signal.aborted) return;
            // Aquí no se tiene tan de cerca. No es un lugar vacío, y no vale la pena insistir.
            if (!b) { t.falla = true; this.avisa(t); return; }
            t.d = prepara(b); this.puntas += t.d.puntas;
            this.poda(k); this.avisa(t);
        }).catch(() => {
            if (this.cerrado) return;
            if (t.corte.signal.aborted) { if (this.t.get(k) === t) this.t.delete(k); return; }
            // Se vuelve a pedir, pero no antes de un rato: cada cuadro que se dibuja pregunta por ella.
            t.falla = true; this.avisa(t);
            setTimeout(() => { if (this.cerrado || this.t.get(k) !== t) return; this.t.delete(k); this.avisa(t); }, ESPERA);
        });
        return t;
    }
    /** Los octetos, o null si nadie las tiene. */
    private async baja(t: Tesela): Promise<Uint8Array | null> {
        const { z, x, y } = t, senal = t.corte.signal, otro = this.otro(), ajena = (o: Otro) => { t.ajena = true; return o.trae(z, x, y, senal); };
        if (otro?.antes(z, x, y)) return ajena(otro);
        const r = await fetch(this.url(z, x, y), { signal: senal });
        if (r.status === 404) return otro ? ajena(otro) : null;
        if (!r.ok) throw new Error(String(r.status));
        return abreGz(r);
    }
    /** Cambió quién entrega las que faltan: se olvidan las que no llegaron y las ajenas, y se piden de nuevo. */
    deNuevo(): void { for (const [k, t] of this.t) if (t.falla || t.ajena || !t.d) { t.corte.abort(); this.t.delete(k); if (t.d) this.puntas -= t.d.puntas; } }
    /** Corta las descargas de lo que quedó atrás. En una red lenta eran la mitad de lo que se bajaba al recorrer. */
    corta(sirve: ReadonlySet<string>): void { this.aLaVista = sirve; for (const [k, t] of this.t) if (!t.d && !t.falla && !sirve.has(k)) { t.corte.abort(); this.t.delete(k); } }
    /** Bota las que hace más rato que nadie mira. Nunca una que se ve, aunque sobre: se pediría de nuevo, y así sin fin. */
    private poda(ultima: string): void {
        for (const [k, t] of this.t) { if (this.puntas <= MAX_PUNTAS) break; if (t.d && k !== ultima && !this.aLaVista.has(k)) { this.puntas -= t.d.puntas; this.t.delete(k); } }
    }
    cierra(): void { this.cerrado = true; for (const t of this.t.values()) t.corte.abort(); this.t.clear(); }
}
