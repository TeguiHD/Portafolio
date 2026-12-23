import { ADELANTE, ARCO, ATRAS, BARRAS, CARGA_LLENA, CURVA, ladoDe, MX, MY, PIE, QUIETO, R, type Bola, type Entrada, type Equipo, type Estado } from "./motor";

/**
 * El bot mueve sus barras con lo mismo que una persona: una altura y un golpe. Ve la bola con retraso, como cualquiera, y los
 * niveles cambian ese retraso, lo rápido que mueve las manos, cuánto se equivoca y si busca el hueco antes de tirar.
 */
export type NivelBot = "facil" | "medio" | "dificil";
const NIVEL: Record<NivelBot, { retraso: number; mano: number; error: number; carga: number; demora: number; busca: boolean }> = {
    facil: { retraso: 23, mano: 1.6, error: 33, carga: 0.4, demora: 20, busca: false },
    medio: { retraso: 14, mano: 2.5, error: 16, carga: 0.7, demora: 10, busca: true },
    dificil: { retraso: 5, mano: 5.4, error: 2.5, carga: 1, demora: 0, busca: true },
};
/** Lo que el bot recuerda entre un paso y el siguiente. */
export interface Cerebro { visto: Bola[]; y: number; cargando: number; meta: number; corrido: number; yerro: number; hasta: number; lista: number }
export const nuevoCerebro = (): Cerebro => ({ visto: [], y: 0, cargando: 0, meta: 0, corrido: 0, yerro: 0, hasta: 0, lista: 0 });

const TOPE_Y = MY - R;
/** A qué altura pasa por `x`, contando los rebotes en los costados. */
function altura(b: Bola, x: number): number {
    if (Math.abs(b.vx) < 0.4) return b.y;
    let y = b.y + (b.vy * (x - b.x)) / b.vx;
    for (let i = 0; i < 4 && Math.abs(y) > TOPE_Y; i++) y = (y > 0 ? 2 : -2) * TOPE_Y - y;
    return Math.max(-TOPE_Y, Math.min(TOPE_Y, y));
}
/** Cuánto estorban los rivales a un tiro que sale con esa pendiente, y si termina en el arco. Más alto es mejor. */
function valor(e: Estado, equipo: Equipo, b: Bola, pendiente: number): number {
    const lado = ladoDe(equipo), tiro: Bola = { x: b.x, y: b.y, vx: lado, vy: pendiente }, llega = altura(tiro, lado * MX);
    let v = Math.abs(llega) < ARCO - R ? 3 : Math.abs(llega) < ARCO + 60 ? 0.6 : 0;
    BARRAS.forEach((f, i) => {
        if (f.equipo === equipo || (f.x - b.x) * lado < 20) return;
        const y = altura(tiro, f.x), cerca = Math.min(...f.monos.map((m) => Math.abs(y - e.barras[i].y - m)));
        if (cerca < PIE.ancho + R + 6) v -= 1;
    });
    return v;
}

export function pensar(e: Estado, equipo: Equipo, nivel: NivelBot, c: Cerebro, azar: () => number): Entrada {
    const n = NIVEL[nivel], lado = ladoDe(equipo);
    if (e.fase !== "juego") { c.visto = []; c.cargando = 0; c.lista = 0; c.y *= 0.92; return { ...QUIETO, y: Math.round(c.y) }; }
    c.visto.push({ ...e.bola }); if (c.visto.length > n.retraso) c.visto.shift();
    const b = c.visto[0], mano = e.mano[equipo], f = BARRAS[mano], o = e.barras[mano], d = (b.x - f.x) * lado, rapida = Math.abs(b.vx) + Math.abs(b.vy);
    if (e.t >= c.hasta) { c.hasta = e.t + 20 + Math.floor(azar() * 30); c.yerro = (azar() - 0.5) * 2 * n.error; }

    /** Pone en `ty` al mono que menos tiene que moverse. */
    const llevar = (ty: number, barra: number) => {
        const g = BARRAS[barra]; let mejor = c.y, falta = 1e9;
        for (const m of g.monos) { const y = ((ty - m) / g.corre) * 100, x = Math.max(-100, Math.min(100, y)), k = Math.abs(x - c.y) + Math.abs(y - x) * 6; if (k < falta) { falta = k; mejor = x; } }
        c.meta = mejor;
    };
    const mover = (patea: boolean): Entrada => { c.y += Math.max(-n.mano, Math.min(n.mano, c.meta - c.y)); return { y: Math.round(c.y), patea }; };

    const alPie = d > ATRAS + 4 && d < ADELANTE - 10 && rapida < (nivel === "facil" ? 7 : 11);
    if (alPie) {
        // Con qué parte del pie pegarle: el fácil, a la suerte; los demás van buscando el hueco mientras la tienen.
        if (c.lista === 0) c.corrido = (azar() - 0.5) * 14;
        if (n.busca && c.lista % 14 === 0) {
            let mejor = -9;
            for (const k of [-10, -7, -3, 0, 3, 7, 10]) { const v = valor(e, equipo, b, (k / PIE.ancho) * CURVA) + azar() * 0.5; if (v > mejor) { mejor = v; c.corrido = k; } }
        }
        c.lista++;
        llevar(b.y - c.corrido + c.yerro * 0.6, mano);
        const pie = f.monos.reduce((p, m) => (Math.abs(o.y + m - b.y) < Math.abs(o.y + p - b.y) ? m : p)) + o.y, justo = Math.abs(pie - (b.y - c.corrido)) < 5 + n.error * 0.7;
        if (c.cargando || (justo && c.lista > n.demora)) {
            c.cargando++;
            // Ya cargado, suelta apenas hay hueco; si no aparece, tira igual.
            const hueco = !n.busca || valor(e, equipo, e.bola, ((e.bola.y - pie) / PIE.ancho) * CURVA) > 1.8;
            if (c.cargando > Math.max(3, CARGA_LLENA * n.carga) && ((justo && hueco) || c.cargando > 40)) { c.cargando = 0; c.lista = 0; return mover(false); }
            return mover(true);
        }
        return mover(false);
    }
    c.lista = 0;
    if (c.cargando) { c.cargando = 0; return mover(false); }

    // Defender: la primera barra propia que la bola va a cruzar se pone en su camino.
    const viene = b.vx * lado < -1.2;
    let barra = mano, falta = 1e9;
    BARRAS.forEach((g, i) => { const q = (b.x - g.x) * lado; if (g.equipo === equipo && q > 0 && q < falta) { falta = q; barra = i; } });
    if (viene) llevar(altura(b, BARRAS[barra].x + lado * 20) + c.yerro, barra);
    else if (d > 90 && falta < 1e9) {
        // La tiene el rival, o rueda lejos: cerrar la línea entre la bola y el arco propio.
        const g = BARRAS[barra], k = (b.x - g.x) / (b.x + lado * MX || 1); llevar(b.y * (1 - k) + c.yerro, barra);
    } else llevar(b.y + c.yerro, mano);
    return mover(false);
}
