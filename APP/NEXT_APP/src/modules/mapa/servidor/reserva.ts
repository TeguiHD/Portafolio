/**
 * Lo último que entregó una fuente, en la memoria del proceso. Se pide solo cuando alguien mira (no hay temporizadores), hay un pedido
 * en vuelo como máximo, lo guardado se entrega mientras se renueva, y si la fuente se cae queda lo anterior con su hora y la falla a la vista.
 */
export interface OpcionesReserva<T> {
    pedir: (previo: T | null) => Promise<T>;
    cadaMs: number;
    /** Lo más que se espera para insistir con una fuente que falló. Se parte por 10 segundos y se cuadruplica: un tropiezo no deja minutos sin datos. */
    pausaMs?: number;
    /** Desde esta edad lo guardado espera a su renovación: quien llega tras horas sin visitas no ve como «ahora» lo de la mañana. */
    viejoMs?: number;
    /** Pasado este tiempo sin una respuesta buena, lo guardado ya no se entrega. */
    maxMs?: number;
    ahora?: () => number;
}
export interface Lectura<T> { dato: T | null; /** Milisegundos de la última respuesta buena. */ revisado: number | null; falla: boolean }

export class Reserva<T> {
    private o: Required<OpcionesReserva<T>>;
    private guardado: { dato: T; revisado: number } | null = null;
    private enVuelo: Promise<void> | null = null;
    private proximo = 0;
    private falla = false;
    private seguidas = 0;
    constructor(o: OpcionesReserva<T>) { this.o = { pausaMs: 60_000, viejoMs: 3 * o.cadaMs, maxMs: 86_400_000, ahora: Date.now, ...o }; }

    /** Con algo reciente guardado contesta al momento. Sin nada, o con algo viejo, espera el pedido hasta `esperaMs`. */
    async leer(esperaMs = 9000): Promise<Lectura<T>> {
        if (this.o.ahora() >= this.proximo) this.renovar();
        if (!this.reciente() && this.enVuelo) {
            let reloj: ReturnType<typeof setTimeout> | undefined;
            await Promise.race([this.enVuelo, new Promise<void>((ya) => { reloj = setTimeout(ya, esperaMs); })]); clearTimeout(reloj);
        }
        const g = this.vigente();
        return { dato: g?.dato ?? null, revisado: this.guardado?.revisado ?? null, falla: this.falla || !g };
    }
    private reciente() { const g = this.vigente(); return g && this.o.ahora() - g.revisado < this.o.viejoMs; }
    private vigente() { const g = this.guardado; return g && this.o.ahora() - g.revisado < this.o.maxMs ? g : null; }
    private renovar() {
        this.enVuelo ??= (async () => this.o.pedir(this.vigente()?.dato ?? null))().then(
            (dato) => { const t = this.o.ahora(); this.guardado = { dato, revisado: t }; this.falla = false; this.seguidas = 0; this.proximo = t + this.o.cadaMs; },
            (e: unknown) => { this.falla = true; this.proximo = this.o.ahora() + Math.min(this.o.pausaMs, 10_000 * 4 ** this.seguidas++); console.warn("[mapa]", e instanceof Error ? e.message : "falla"); },
        ).finally(() => { this.enVuelo = null; });
    }
}
