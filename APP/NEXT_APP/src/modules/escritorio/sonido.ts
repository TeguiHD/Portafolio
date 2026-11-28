/**
 * Los sonidos del modo escritorio. El clic «Mouse» es una grabación de un mouse real: la de bait.cl, usada con permiso de
 * su autor, Bastián Alexis (28-11-2026), en public/escritorio/sonidos/clic.mp3; se toca como en bait.cl, un tramo al
 * presionar y otro al soltar, con la velocidad un poco al azar. Si no llega, suena el clic sintetizado. El resto se
 * fabrica con síntesis (sintesis.ts): cuatro variantes por golpe del clic y ocho teclas, para que no suene a máquina. Las muestras se dibujan una vez, apenas carga la
 * página si el sonido está encendido (en una pantalla táctil parte apagado: se dibujan recién al encenderlo); el contexto
 * de audio nace con el primer gesto, como exigen los navegadores, y se suspende con la pestaña oculta.
 * Como Windows, no hay sonidos al abrir, minimizar o cerrar ventanas: solo el clic, el teclado, las notificaciones y el
 * inicio de sesión.
 */
import { sintetizarAviso, sintetizarClic, sintetizarTecla, type TipoClic } from "./sintesis";

export type { TipoClic } from "./sintesis";
export type Aviso = "notificacion" | "inicio";

export interface PreferenciasSonido {
    activo: boolean;
    /** 0 a 1. La ganancia es su cuadrado: el oído percibe el volumen en escala logarítmica. */
    volumen: number;
    tipo: TipoClic;
    clic: boolean;
    teclas: boolean;
    /** Notificaciones e inicio de sesión. */
    avisos: boolean;
}

export const TIPOS_CLIC: { id: TipoClic; nombre: string; detalle: string }[] = [
    { id: "mouse", nombre: "Mouse", detalle: "Un mouse real, grabado al presionar y al soltar" },
    { id: "silencioso", nombre: "Silencioso", detalle: "Apagado, como un mouse sin clic" },
    { id: "retro", nombre: "Retro", detalle: "Con más cuerpo, como un mouse antiguo" },
];

const CLAVE = "escritorio:sonido";
const GRABACION = "/escritorio/sonidos/clic.mp3";
/** Dónde está cada golpe en la grabación (desde y duración, en segundos) y con qué volumen suena. */
const TRAMOS = { presionar: [0, 0.085, 0.9], soltar: [0.1, 0.07, 0.6] } as const;
const SR = 44100;
const BASE: PreferenciasSonido = { activo: true, volumen: 0.6, tipo: "mouse", clic: true, teclas: true, avisos: true };

/**
 * Lo guardado, validado campo por campo. En pantallas táctiles el sonido parte apagado: un toque no suena a mouse.
 * Las preferencias de la versión anterior («suave», «ventanas») caen a lo de fábrica sin romper nada.
 */
export function interpretarPreferencias(texto: string | null, tactil: boolean): PreferenciasSonido {
    const p: PreferenciasSonido = { ...BASE, activo: !tactil };
    try {
        const g = JSON.parse(texto ?? "null") as Partial<Record<keyof PreferenciasSonido, unknown>> | null;
        if (g && typeof g === "object") {
            for (const k of ["activo", "clic", "teclas", "avisos"] as const) if (typeof g[k] === "boolean") p[k] = g[k];
            if (typeof g.volumen === "number" && g.volumen >= 0 && g.volumen <= 1) p.volumen = g.volumen;
            if (typeof g.tipo === "string" && TIPOS_CLIC.some((t) => t.id === g.tipo)) p.tipo = g.tipo as TipoClic;
        }
    } catch { /* dato roto: valen las de fábrica */ }
    return p;
}

export function leerPreferencias(tactil: boolean): PreferenciasSonido {
    let texto: string | null = null;
    try { texto = localStorage.getItem(CLAVE); } catch { /* sin almacenamiento */ }
    return interpretarPreferencias(texto, tactil);
}

function aBuffer(x: Float32Array): AudioBuffer {
    const b = new AudioBuffer({ length: x.length, numberOfChannels: 1, sampleRate: SR });
    b.getChannelData(0).set(x);
    return b;
}

export class SonidoEscritorio {
    private ctx: AudioContext | null = null;
    private maestro: GainNode | null = null;
    private clics: Partial<Record<TipoClic, { presionar: AudioBuffer[]; soltar: AudioBuffer[] }>> = {};
    private teclas: AudioBuffer[] = [];
    private avisos: Partial<Record<Aviso, AudioBuffer>> = {};
    private grabado: AudioBuffer | null = null;
    private preparando: Promise<void> | null = null;
    /** Listo para sonar según lo elegido: con el sonido apagado no hay nada que preparar. */
    readonly listo: Promise<void>;

    constructor(public prefs: PreferenciasSonido) {
        this.listo = prefs.activo ? this.preparar() : Promise.resolve();
    }

    /** Las muestras se fabrican una sola vez, la primera que hacen falta. */
    private preparar(): Promise<void> {
        this.preparando ??= this.fabricar();
        return this.preparando;
    }

    /** Primero el clic elegido (el primer toque no espera a los demás); el resto, en pausas, sin trabar la página. */
    private async fabricar() {
        if (typeof AudioBuffer === "undefined") return;
        const pausa = () => new Promise<void>((r) => setTimeout(r, 0));
        // La grabación se decodifica sin esperar el primer gesto: un contexto fuera de línea no necesita permiso para
        // decodificar, y el búfer sirve después en el contexto que suena. Así el primer clic ya es el real.
        try {
            const r = await fetch(GRABACION);
            if (r.ok) this.grabado = await new OfflineAudioContext(1, 1, SR).decodeAudioData(await r.arrayBuffer());
        } catch { /* sin la grabación suena el sintetizado */ }
        const orden = [this.prefs.tipo, ...TIPOS_CLIC.map((t) => t.id).filter((t) => t !== this.prefs.tipo)];
        for (const t of orden) {
            try {
                this.clics[t] = {
                    presionar: [1, 2, 3, 4].map((s) => aBuffer(sintetizarClic(t, "presionar", s, SR))),
                    soltar: [1, 2, 3, 4].map((s) => aBuffer(sintetizarClic(t, "soltar", s, SR))),
                };
            } catch { /* este tipo no suena; los demás sí */ }
            await pausa();
        }
        try { this.teclas = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => aBuffer(sintetizarTecla(s, SR))); } catch { /* sin teclado */ }
        await pausa();
        for (const a of ["notificacion", "inicio"] as const) {
            try { this.avisos[a] = aBuffer(sintetizarAviso(a, SR)); } catch { /* sin este aviso */ }
        }
    }

    cambiar(p: Partial<PreferenciasSonido>) {
        this.prefs = { ...this.prefs, ...p };
        try { localStorage.setItem(CLAVE, JSON.stringify(this.prefs)); } catch { /* vale para esta visita */ }
        if (this.prefs.activo) void this.preparar();
        this.ajustarVolumen();
    }

    private ajustarVolumen() {
        if (this.maestro) this.maestro.gain.value = this.prefs.activo ? this.prefs.volumen ** 2 : 0;
    }

    private asegurar(): boolean {
        if (typeof AudioContext === "undefined") return false;
        if (!this.ctx) {
            this.ctx = new AudioContext({ latencyHint: "interactive" });
            this.maestro = this.ctx.createGain();
            this.maestro.connect(this.ctx.destination);
        }
        if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => undefined);
        this.ajustarVolumen();
        return true;
    }

    private tocar(b: AudioBuffer | undefined, fuerza: number, variacion: number) {
        if (!b || !this.prefs.activo || this.prefs.volumen <= 0 || !this.asegurar() || !this.ctx || !this.maestro) return;
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = b;
        s.playbackRate.value = 1 + (Math.random() * 2 - 1) * variacion;
        g.gain.value = fuerza;
        s.connect(g).connect(this.maestro);
        s.start();
    }

    private alAzar(lista?: AudioBuffer[]) { return lista?.[Math.floor(Math.random() * lista.length)]; }

    /** Un golpe de la grabación real, si está y el tipo es «Mouse». Devuelve si sonó. */
    private tramo(fase: keyof typeof TRAMOS, fuerza: number): boolean {
        if (this.prefs.tipo !== "mouse" || !this.grabado) return false;
        if (!this.prefs.activo || this.prefs.volumen <= 0 || !this.asegurar() || !this.ctx || !this.maestro) return true;
        const [desde, dura, vol] = TRAMOS[fase];
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = this.grabado;
        s.playbackRate.value = 1 + (Math.random() * 2 - 1) * 0.04;
        g.gain.value = vol * fuerza;
        s.connect(g).connect(this.maestro);
        s.start(0, desde, dura);
        return true;
    }

    /** El golpe de soltar ya viene más suave de fábrica (como en un mouse real): los dos se tocan con la misma fuerza. */
    presionar(fuerza = 1) { if (this.prefs.clic && !this.tramo("presionar", fuerza)) this.tocar(this.alAzar(this.clics[this.prefs.tipo]?.presionar), fuerza, 0.04); }
    soltar(fuerza = 1) { if (this.prefs.clic && !this.tramo("soltar", fuerza)) this.tocar(this.alAzar(this.clics[this.prefs.tipo]?.soltar), fuerza, 0.04); }
    /** Enter, espacio y borrar suenan más fuerte que las letras. */
    tecla(fuerte: boolean) { if (this.prefs.teclas) this.tocar(this.alAzar(this.teclas), fuerte ? 0.75 : 0.5, 0.08); }
    aviso(a: Aviso) { if (this.prefs.avisos) this.tocar(this.avisos[a], 0.8, 0); }
    /** Para probar el tipo elegido: golpe y retorno, aunque el clic del mouse esté apagado. */
    muestra() {
        void this.preparar().then(() => {
            const c = this.clics[this.prefs.tipo];
            if (!this.tramo("presionar", 1)) this.tocar(this.alAzar(c?.presionar), 1, 0.04);
            setTimeout(() => { if (!this.tramo("soltar", 1)) this.tocar(this.alAzar(c?.soltar), 1, 0.04); }, 95);
        });
    }
    suspender(v: boolean) {
        if (this.ctx) void (v ? this.ctx.suspend() : this.ctx.resume()).catch(() => undefined);
    }
    cerrar() {
        void this.ctx?.close().catch(() => undefined);
        this.ctx = null; this.maestro = null;
    }
}
