import { ALTO, ANCHO, ARCO, AUTO, CARGA_LLENA, equipoDe, QUIETO, R_BALON, R_JUGADOR, ALCANCE, type Entrada, type Estado } from "./motor";

/**
 * El bot: uno va al balón y el otro cubre o se muestra para el pase. No ve nada que una persona no vea; los niveles cambian
 * lo rápido que corre, cada cuánto lo piensa de nuevo y cuánto se equivoca al apuntar.
 */
export type NivelBot = "facil" | "medio" | "dificil";
const NIVEL: Record<NivelBot, { corre: number; cada: number; error: number; pica: number; lejos: number }> = {
    facil: { corre: 0.76, cada: 20, error: 0.4, pica: 0, lejos: 240 },
    medio: { corre: 0.9, cada: 11, error: 0.2, pica: 0.35, lejos: 280 },
    dificil: { corre: 1, cada: 5, error: 0.05, pica: 0.6, lejos: 330 },
};
/** Lo que cada bot recuerda entre una decisión y la siguiente. */
export interface Cerebro { hasta: number; x: number; y: number; carga: number; apunta: [number, number] | null; pica: boolean }
export const nuevoCerebro = (): Cerebro => ({ hasta: 0, x: 0, y: 0, carga: 0, apunta: null, pica: false });

const largo = (x: number, y: number) => Math.sqrt(x * x + y * y);
/** Dónde y cuándo alcanza el balón: lo adelanta hasta que le da el tiempo de llegar. */
function encuentro(e: Estado, i: number, corre: number): { x: number; y: number; en: number } {
    let { x, y, vx, vy } = e.balon; const j = e.jugadores[i];
    for (let k = 0; k <= 90; k += 3) {
        if (largo(x - j.x, y - j.y) - 24 <= k * 3.6 * corre) return { x, y, en: k };
        for (let n = 0; n < 3; n++) { vx *= 0.988; vy *= 0.988; x += vx; y += vy; if (y < R_BALON || y > ALTO - R_BALON) vy = -vy * 0.7; if (x < R_BALON || x > ANCHO - R_BALON) vx = -vx * 0.7; }
    }
    return { x, y, en: 90 };
}
/** Cuánto estorban los rivales entre dos puntos: 0 libre. */
function tapado(e: Estado, i: number, x: number, y: number, tx: number, ty: number): number {
    const dx = tx - x, dy = ty - y, l = largo(dx, dy) || 1; let peor = 0;
    e.jugadores.forEach((r, k) => {
        if (equipoDe(k) === equipoDe(i)) return;
        const p = ((r.x - x) * dx + (r.y - y) * dy) / l;
        if (p < 0 || p > l) return;
        peor = Math.max(peor, 1 - Math.abs((r.x - x) * dy - (r.y - y) * dx) / l / 40);
    });
    return peor;
}

export function pensar(e: Estado, i: number, nivel: NivelBot, c: Cerebro, azar: () => number): Entrada {
    if (e.fase !== "juego") { c.hasta = 0; c.carga = 0; return QUIETO; }
    const n = NIVEL[nivel], yo = e.jugadores[i], eq = equipoDe(i), b = e.balon, otro = e.jugadores[(i + 2) % 4], lado = eq ? -1 : 1, arcoRival = eq ? 0 : ANCHO, arcoMio = eq ? ANCHO : 0;
    const cerca = largo(b.x - yo.x, b.y - yo.y) < R_JUGADOR + R_BALON + ALCANCE;
    if (e.t >= c.hasta) {
        c.hasta = e.t + n.cada + Math.floor(azar() * 5); c.pica = false; c.apunta = null;
        const mio = encuentro(e, i, n.corre), suyo = encuentro(e, (i + 2) % 4, n.corre), voy = mio.en < suyo.en || (mio.en === suyo.en && i < 2) || cerca;
        let tx: number, ty: number;
        if (voy) {
            // Hueco del arco: el punto con menos rivales de por medio.
            let mejor = 9, gy = ALTO / 2;
            for (const y of [ARCO[0] + 26, ALTO / 2, ARCO[1] - 26]) { const v = tapado(e, i, b.x, b.y, arcoRival, y) + Math.abs(y - b.y) / 900 + azar() * 0.12; if (v < mejor) { mejor = v; gy = y; } }
            const falta = Math.abs(arcoRival - b.x), alPase = (otro.x - b.x) * lado > 60 && tapado(e, i, b.x, b.y, otro.x, otro.y) < 0.2 && mejor > 0.55;
            const mx = alPase ? otro.x + lado * 50 : arcoRival, my = alPase ? otro.y : gy, l = largo(mx - mio.x, my - mio.y) || 1, ux = (mx - mio.x) / l, uy = (my - mio.y) / l;
            const detras = (mio.x - yo.x) * ux + (mio.y - yo.y) * uy;
            if (cerca) {
                // Con el balón: patea si hay hueco o está cerca; si no, avanza esquivando.
                if (alPase || falta < n.lejos * (mejor < 0.4 ? 1 : 0.55)) { c.apunta = [mx, my]; tx = b.x + ux * 40; ty = b.y + uy * 40; }
                else { const esq = tapado(e, i, yo.x, yo.y, yo.x + lado * 150, yo.y); tx = yo.x + lado * 90; ty = yo.y + (esq > 0.3 ? (yo.y < ALTO / 2 ? 80 : -80) : (gy - yo.y) * 0.25); }
                // De espaldas al arco propio no se conduce hacia él: se sale por la banda.
                if (Math.abs(yo.x - arcoMio) < 330 && (yo.x - b.x) * lado > 4) { c.apunta = null; tx = yo.x + lado * 24; ty = yo.y + (yo.y < ALTO / 2 ? -80 : 80); }
            } else if (detras > 6) { tx = mio.x - ux * 14; ty = mio.y - uy * 14; }
            else { const s = yo.y < mio.y ? -1 : 1; tx = mio.x - ux * 46; ty = mio.y - uy * 46 + s * 26; } // Está por delante: vuelve por el costado.
            c.pica = azar() < n.pica && !cerca && mio.en > 9 && largo(tx - yo.x, ty - yo.y) > 90;
        } else {
            const atacamos = (otro.x - b.x) * lado > -40 && largo(otro.x - b.x, otro.y - b.y) < 70;
            if (atacamos) { tx = b.x + lado * 150; ty = b.y < ALTO / 2 ? 350 : 150; }
            else {
                // Cubrir: sobre la línea entre el balón y el arco, más metido mientras más cerca está el peligro.
                const p = Math.abs(b.x - arcoMio) / ANCHO, k = p < 0.5 ? 0.24 + 0.1 * p : 0.4;
                tx = arcoMio + (b.x - arcoMio) * k + lado * 22; ty = ALTO / 2 + (b.y - ALTO / 2) * (k + 0.06) * 1.25;
                if (p < 0.45) ty = Math.min(ARCO[1] - 18, Math.max(ARCO[0] + 18, ty));
            }
            tx = Math.min(ANCHO - 34, Math.max(34, tx));
        }
        // ¡Auto!: salir del carril. El fácil se distrae.
        if (e.auto && (nivel !== "facil" || azar() < 0.5)) {
            const cy = AUTO.carriles[e.auto.carril], pasa = (e.auto.x - yo.x) * e.auto.dir > AUTO.largo;
            if (!pasa && Math.abs(yo.y - cy) < AUTO.ancho / 2 + 34) { ty = cy < ALTO / 2 ? cy + 110 : cy - 110; tx = yo.x + (tx - yo.x) * 0.4; c.apunta = null; }
            else if (!pasa && Math.abs(ty - cy) < AUTO.ancho / 2 + 26) ty = cy < ALTO / 2 ? cy + 84 : cy - 84;
        }
        const dx = tx - yo.x, dy = ty - yo.y, d = largo(dx, dy), giro = (azar() * 2 - 1) * n.error * (c.apunta ? 1 : 0.35), v = d < 14 ? d / 14 : 1;
        // Rotar por un ángulo chico sin senos: basta con (1, giro) normalizado.
        const ux = d ? dx / d : 0, uy = d ? dy / d : 0, g = largo(1, giro);
        c.x = Math.round(((ux - uy * giro) / g) * v * n.corre * 100); c.y = Math.round(((uy + ux * giro) / g) * v * n.corre * 100);
    }
    // Cargar y soltar: más lejos, más carga.
    let patea = false;
    if (c.apunta && cerca) {
        const pide = Math.min(CARGA_LLENA, 6 + largo(c.apunta[0] - yo.x, c.apunta[1] - yo.y) / 13);
        const l = largo(c.apunta[0] - yo.x, c.apunta[1] - yo.y) || 1, mira = (yo.mx * (c.apunta[0] - yo.x) + yo.my * (c.apunta[1] - yo.y)) / l;
        patea = c.carga < pide || mira < 0.9;
        c.carga = patea ? c.carga + 1 : 0;
    } else if (c.carga) { patea = cerca; c.carga = cerca ? c.carga : 0; if (cerca) c.carga = 0; patea = false; }
    return { x: c.x, y: c.y, patea, pica: c.pica && yo.pique === 0 };
}
