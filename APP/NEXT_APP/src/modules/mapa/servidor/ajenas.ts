/**
 * Las calles de fuera de Chile. El planeta entero pesa 140 GB y no cabe aquí: cada tesela se pide a OpenFreeMap cuando alguien la mira, se deja
 * solo con lo que el mapa dibuja y se guarda un rato.
 *
 * La pide este servidor y no el navegador, para que quien mira no le muestre su dirección ni el lugar que busca a un tercero. La dirección es
 * fija y lo único que cambia son tres números ya validados: esta puerta no sirve para pedir otra cosa.
 *
 * Si OpenFreeMap falla o tarda, se dice de inmediato y la página agranda el mapa propio, que llega menos cerca. Mientras siga caído no se insiste.
 * Condiciones: https://openfreemap.org/tos/ (uso comercial permitido, sin clave ni tope de vistas, sin garantía de que siga existiendo).
 */
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import { adelgaza } from "../adelgaza";
import type { Parte } from "../clases";
import { NIVEL_CASAS, NIVEL_MAXIMO } from "../niveles";
import type { Pedir } from "./red";

export const direccion = (z: number, x: number, y: number) => `https://tiles.openfreemap.org/planet/latest/${z}/${x}/${y}.pbf`;

/** Una tesela del centro de Tokio pesa 0,35 MB comprimida y 0,6 abierta. */
const MAX_BYTES = 3_000_000, PLAZO = 4000;
const abre = promisify(gunzip), cierra = promisify(gzip);
const CUARTOS = [[0, 0], [1, 0], [0, 1], [1, 1]] as const;
/** Lo que queda de una descarga: las calles y, si es del último nivel, las casas en cuatro cuartos. Sin nada: la fuente respondió bien y sin contenido. */
type Guardada = Buffer[];

export interface OpcionesAjenas {
    pedir: Pedir;
    /** Cuánta memoria pueden ocupar las guardadas. */
    maxMemoria?: number;
    /**
     * Cuántas se trabajan a la vez y cuántas esperan turno. Cuántas por minuto baja una sola visita, y cuántas entre todas: que nadie vacíe un
     * servicio gratuito a través de este ni deje al resto del sitio sin procesador. Lo que ya está guardado no cuenta.
     */
    aLaVez?: number; enEspera?: number; porVisita?: number; porMinuto?: number;
    ahora?: () => number;
}

export class Ajenas {
    private readonly o: Required<OpcionesAjenas>;
    private readonly guardadas = new Map<string, Guardada>();
    private readonly enVuelo = new Map<string, Promise<Guardada | null>>();
    private memoria = 0;
    private hasta = 0; private seguidas = 0;
    private minuto = 0; private pedidas = 0;
    /** De quién vino cada pedido, solo durante el minuto que corre. */
    private readonly visitas = new Map<string, number>();
    private trabajando = 0; private readonly fila: (() => void)[] = [];
    constructor(o: OpcionesAjenas) { this.o = { maxMemoria: 24_000_000, aLaVez: 4, enEspera: 60, porVisita: 150, porMinuto: 300, ahora: Date.now, ...o }; }

    /** La tesela en gzip, `vacia` si la fuente dice que ahí no hay nada, o null si ahora no se puede: quien llama usa lo propio. */
    async tesela(parte: Parte, z: number, x: number, y: number, quien = ""): Promise<Buffer | "vacia" | null> {
        // Las casas se piden un nivel más cerca, pero salen de la misma descarga que las calles.
        const casas = parte === "casas", cual = casas ? 1 + (x & 1) + 2 * (y & 1) : 0;
        if (casas) { if (z !== NIVEL_CASAS) return null; z--; x >>= 1; y >>= 1; }
        const k = `${z}/${x}/${y}`, ya = this.guardadas.get(k), da = (g: Guardada | null) => (g ? (g.length ? (g[cual] ?? null) : "vacia") : null);
        if (ya) { this.guardadas.delete(k); this.guardadas.set(k, ya); return da(ya); }
        let v = this.enVuelo.get(k);
        if (!v) {
            const t = this.o.ahora();
            if (t < this.hasta || this.fila.length >= this.o.enEspera) return null;
            if (t - this.minuto >= 60_000) { this.minuto = t; this.pedidas = 0; this.visitas.clear(); }
            const suyas = this.visitas.get(quien) ?? 0;
            if (suyas >= this.o.porVisita || this.pedidas >= this.o.porMinuto) return null;
            this.pedidas++; this.visitas.set(quien, suyas + 1);
            v = this.turno(() => this.trae(k, z, x, y)).finally(() => this.enVuelo.delete(k));
            this.enVuelo.set(k, v);
        }
        return da(await v);
    }

    /** Espera su turno. Si mientras tanto la fuente se cayó, no sale a preguntar. */
    private async turno(f: () => Promise<Guardada | null>): Promise<Guardada | null> {
        if (this.trabajando >= this.o.aLaVez) await new Promise<void>((s) => this.fila.push(s)); else this.trabajando++;
        try { return this.o.ahora() < this.hasta ? null : await f(); } finally { const sigue = this.fila.shift(); if (sigue) sigue(); else this.trabajando--; }
    }
    private async trae(k: string, z: number, x: number, y: number): Promise<Guardada | null> {
        let bytes: Uint8Array;
        try {
            const r = await this.o.pedir(direccion(z, x, y), { maxBytes: MAX_BYTES, plazo: PLAZO, seguido: true });
            if (r.estado !== 200) throw new Error(`OpenFreeMap respondió ${r.estado}`);
            bytes = r.cuerpo[0] === 0x1f && r.cuerpo[1] === 0x8b ? await abre(r.cuerpo, { maxOutputLength: MAX_BYTES }) : r.cuerpo;
            this.seguidas = 0;
        } catch (e) {
            // La primera falla puede ser un tropiezo de la red: se espera poco. Si sigue, cada vez más, hasta cinco minutos.
            this.hasta = this.o.ahora() + Math.min(300_000, 5000 * 3 ** this.seguidas++);
            console.warn("[mapa] calles de afuera:", e instanceof Error ? e.message : "falla");
            return null;
        }
        // Así entrega OpenFreeMap un desierto: responde bien y sin contenido. Es lo único que cuenta como vacío.
        if (!bytes.length) { this.guarda(k, []); return []; }
        try {
            const partes = [adelgaza(bytes, z, "openmaptiles"), ...(z === NIVEL_MAXIMO ? CUARTOS.map((q) => adelgaza(bytes, z, "openmaptiles", "casas", q)) : [])], g = (await Promise.all(partes.map((p) => cierra(p, { level: 6 })))) as Guardada;
            this.guarda(k, g);
            return g;
        } catch (e) { console.warn("[mapa] tesela de afuera ilegible:", k, e instanceof Error ? e.message : ""); return null; }
    }
    private guarda(k: string, g: Guardada): void {
        const pesa = (v: Guardada) => v.reduce((s, b) => s + b.length, 100);
        this.guardadas.set(k, g); this.memoria += pesa(g);
        for (const [q, v] of this.guardadas) { if (this.memoria <= this.o.maxMemoria || q === k) break; this.guardadas.delete(q); this.memoria -= pesa(v); }
    }
    /** Para las pruebas y para saber si la página está con lo ajeno o con lo propio. */
    get estado() { return { guardadas: this.guardadas.size, memoria: this.memoria, enPausa: this.o.ahora() < this.hasta }; }
}
