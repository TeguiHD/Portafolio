/**
 * Rayuela chilena: física y reglas. Metros y segundos; x hacia la derecha, y hacia el cajón, z hacia arriba. Se avanza a paso
 * fijo y solo con sumas, productos y raíces, que dan lo mismo en todos los navegadores: por enlace, los dos equipos llegan al
 * mismo resultado con el mismo tiro.
 */
export const G = 9.80665, PASO = 1 / 240, DISTANCIA = 14;
/** El tejo de los federados: un cilindro de acero de unos 2 kg. */
export const R = 0.045, ALTO = 0.045;
/** El cajón: un metro por lado, 15 cm de alto adelante y levemente inclinado hacia quien lanza. */
export const LADO = 0.5, BORDE = 0.15, PENDIENTE = 0.16, TABLA = 0.42;
/** De dónde sale el tejo: la mano, un paso delante del cuerpo. */
export const MANO = { x: 0.16, y: 0.3, z: 0.95 };
const RETIENE = 0.26, FRENO = 11, REBOTE_TABLA = 0.18, REBOTE_TIERRA = 0.12, CHOQUE = 0.35;

export interface V3 { x: number; y: number; z: number }
/** Dónde quedó: en la greda, o afuera (no cuenta). */
export interface Tejo { de: 0 | 1; x: number; y: number; z: number; vx: number; vy: number; vz: number; donde: "mano" | "aire" | "greda" | "tierra" }
export type Suceso = { que: "cae"; donde: "greda" | "tierra" | "tabla"; x: number; y: number; v: number; tejo: number } | { que: "choca"; x: number; y: number; v: number };

/** Alto de la greda en ese punto del cajón. */
export const greda = (y: number): number => BORDE + (y - DISTANCIA + LADO) * PENDIENTE;
const enCajon = (x: number, y: number) => Math.abs(x) <= LADO - R * 0.5 && Math.abs(y - DISTANCIA) <= LADO - R * 0.5;
/** Lo que separa el borde del tejo de la lienza; cero o menos es quemada. */
export const falta = (t: Tejo): number => Math.abs(t.y - DISTANCIA) - R;
export const quema = (t: Tejo): boolean => t.donde === "greda" && falta(t) <= 0;

/** El cajón visto desde la tierra: lo que rueda afuera choca con sus tablas y se queda ahí. */
function topa(t: Tejo) {
    const dx = LADO + R - Math.abs(t.x), dy = LADO + R - Math.abs(t.y - DISTANCIA); if (dx <= 0 || dy <= 0) return;
    if (dx < dy) { t.x += t.x > 0 ? dx : -dx; t.vx = 0; } else { t.y += t.y > DISTANCIA ? dy : -dy; t.vy = 0; }
}

/** Avanza un paso. Devuelve si algo se sigue moviendo. */
export function paso(tejos: Tejo[], sucesos: Suceso[]): boolean {
    let vivo = false;
    tejos.forEach((t, i) => {
        if (t.donde === "aire") {
            vivo = true; t.x += t.vx * PASO; t.y += t.vy * PASO; t.z += t.vz * PASO - (G * PASO * PASO) / 2; t.vz -= G * PASO;
            const fondo = DISTANCIA + LADO;
            // La tabla de atrás ataja lo que viene largo: el tejo cae a la greda casi sin fuerza.
            if (t.vy > 0 && t.y + R > fondo && t.y - R < fondo && Math.abs(t.x) < LADO && t.z < greda(fondo) + TABLA) { sucesos.push({ que: "cae", donde: "tabla", x: t.x, y: fondo, v: t.vy, tejo: i }); t.y = fondo - R; t.vy *= -REBOTE_TABLA; t.vx *= 0.5; t.vz *= 0.5; }
            if (enCajon(t.x, t.y)) {
                const hundido = greda(t.y) + ALTO / 2 - t.z;
                if (hundido >= 0) {
                    // Se devuelve al instante exacto en que tocó: a esta velocidad un paso son casi cuatro centímetros.
                    const k = Math.min(PASO, hundido / Math.max(0.1, t.vy * PENDIENTE - t.vz)); t.x -= t.vx * k; t.y -= t.vy * k;
                    sucesos.push({ que: "cae", donde: "greda", x: t.x, y: t.y, v: Math.sqrt(t.vx * t.vx + t.vy * t.vy + t.vz * t.vz), tejo: i }); t.donde = "greda"; t.vx *= RETIENE; t.vy *= RETIENE; t.vz = 0;
                }
            } else if (t.z <= ALTO / 2) {
                if (t.vz < -1.2) { sucesos.push({ que: "cae", donde: "tierra", x: t.x, y: t.y, v: -t.vz, tejo: i }); t.vz *= -REBOTE_TIERRA; t.vx *= 0.3; t.vy *= 0.3; t.z = ALTO / 2; } else { t.donde = "tierra"; t.vz = 0; }
            } else if (Math.abs(t.x) < LADO + R && t.y > DISTANCIA - LADO - R && t.y < DISTANCIA - LADO && t.z < BORDE && t.vy > 0) t.vy *= -0.2; // Pega en la tabla de adelante.
        }
        if (t.donde === "greda" || t.donde === "tierra") {
            const v = Math.sqrt(t.vx * t.vx + t.vy * t.vy);
            if (v > 0) {
                vivo = true; const f = Math.max(0, v - FRENO * PASO) / v; t.vx *= f; t.vy *= f; t.x += t.vx * PASO; t.y += t.vy * PASO;
                if (t.donde === "greda") { // Las tablas del cajón no lo dejan salir una vez adentro.
                    const m = LADO - R, dy = t.y - DISTANCIA; if (Math.abs(t.x) > m) { t.x = t.x > 0 ? m : -m; if (t.x * t.vx > 0) t.vx *= -0.2; } if (Math.abs(dy) > m) { t.y = DISTANCIA + (dy > 0 ? m : -m); if (dy * t.vy > 0) t.vy *= -0.2; }
                }
            }
            if (t.donde === "tierra") topa(t);
            t.z = t.donde === "greda" ? greda(t.y) + ALTO / 2 : ALTO / 2;
        }
    });
    // Los tejos se empujan sobre la greda: se puede sacar uno ajeno de la lienza, o acercar uno propio.
    for (let a = 0; a < tejos.length; a++) for (let b = a + 1; b < tejos.length; b++) {
        const p = tejos[a]!, q = tejos[b]!; if (p.donde !== q.donde || p.donde === "mano" || p.donde === "aire") continue;
        const dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy; if (d2 >= 4 * R * R) continue;
        const d = Math.sqrt(d2) || 1e-6, nx = d2 ? dx / d : 0, ny = d2 ? dy / d : 1, pisa = (2 * R - d) / 2 + 1e-6;
        p.x -= nx * pisa; p.y -= ny * pisa; q.x += nx * pisa; q.y += ny * pisa;
        const v = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
        if (v > 0) { const j = ((1 + CHOQUE) * v) / 2; p.vx -= j * nx; p.vy -= j * ny; q.vx += j * nx; q.vy += j * ny; if (v > 0.05) sucesos.push({ que: "choca", x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, v }); }
        vivo = true;
    }
    return vivo;
}

// ——— El tiro ———
/** Altura del lanzamiento: rasante corre y empuja, globo cae de punta y se queda. Es cuánto sube por cada metro que avanza. */
export const TIROS = { rasante: 0.7, normal: 1.05, globo: 1.7 } as const;
export type Altura = keyof typeof TIROS;
/** Qué tan largo llega con cada fuerza (0 a 1), en metros antes o después de la lienza, y cuánto se puede abrir hacia un lado. */
export const CORTO = -1.3, LARGO = 1.1, ANCHO = 0.7;

/** La velocidad con que hay que soltarlo para que toque la greda a esa distancia de la mano. */
export function velocidad(dx: number, dy: number, sube: number, hasta: number): V3 {
    // Tiro oblicuo: z = z0 + s·d − g·d²/(2·vh²), con d la distancia en el suelo. Se despeja vh.
    const d = Math.sqrt(dx * dx + dy * dy), vh = Math.sqrt((G * d * d) / (2 * (MANO.z + sube * d - hasta)));
    return { x: (vh * dx) / d, y: (vh * dy) / d, z: vh * sube };
}
/** Cuánto corre sobre la greda después de caer con esa altura de tiro, hacia adelante. */
export function corre(altura: Altura): number { const v = velocidad(-MANO.x, DISTANCIA - MANO.y, TIROS[altura], greda(DISTANCIA) + ALTO / 2).y * RETIENE; return (v * v) / (2 * FRENO); }
/** Dónde se quedaría con esa puntería si no choca con nada: `lado` de −1 a 1 y `fuerza` de 0 a 1. */
export const destino = (lado: number, fuerza: number): { x: number; y: number } => ({ x: lado * ANCHO, y: DISTANCIA + CORTO + (LARGO - CORTO) * fuerza });
export const fuerzaPara = (y: number): number => (y - DISTANCIA - CORTO) / (LARGO - CORTO);
/** De la puntería al tiro. Un rasante toca antes y corre más, pero los tres se quedan donde se apunta. */
export function apuntar(lado: number, fuerza: number, altura: Altura): V3 {
    const d = destino(lado, fuerza), y = d.y - corre(altura); return velocidad(d.x - MANO.x, y - MANO.y, TIROS[altura], greda(Math.min(DISTANCIA + LADO, Math.max(DISTANCIA - LADO, y))) + ALTO / 2);
}

// ——— Las reglas ———
export const POR_MANO = 2, META = 8;
export interface Juego {
    /** Los cuatro tejos de la mano: los que ya se lanzaron, en orden. */
    tejos: Tejo[]; puntos: [number, number]; turno: 0 | 1; /** Quién abrió esta mano. */ abre: 0 | 1; mano: number; /** Cuántos tiros van en el partido: numera los mensajes. */ tiros: number; gana: 0 | 1 | null;
}
export interface Cierre { suma: [number, number]; quemadas: [number, number]; /** El tejo que se llevó el punto por cercanía. */ cerca: number | null }

export const nuevo = (abre: 0 | 1 = 0): Juego => ({ tejos: [], puntos: [0, 0], turno: abre, abre, mano: 1, tiros: 0, gana: null });
export const enMano = (de: 0 | 1, v: V3): Tejo => ({ de, ...MANO, vx: v.x, vy: v.y, vz: v.z, donde: "aire" });

/** Cómo se reparten los puntos: cada quemada vale 2; si nadie quema, el tejo más cerca de la lienza vale 1. */
export function contar(tejos: Tejo[]): Cierre {
    const quemadas: [number, number] = [0, 0]; for (const t of tejos) if (quema(t)) quemadas[t.de]++;
    if (quemadas[0] + quemadas[1]) return { suma: [quemadas[0] * 2, quemadas[1] * 2], quemadas, cerca: null };
    let cerca: number | null = null, empate = false;
    tejos.forEach((t, i) => { if (t.donde !== "greda") return; const d = cerca === null ? 1 : falta(t) - falta(tejos[cerca]!); if (cerca === null || d < -1e-6) { cerca = i; empate = false; } else if (d < 1e-6 && t.de !== tejos[cerca]!.de) empate = true; });
    if (cerca === null || empate) return { suma: [0, 0], quemadas, cerca: null };
    return { suma: tejos[cerca]!.de ? [0, 1] : [1, 0], quemadas, cerca };
}

/** Después de que todo se detuvo: pasa el turno o cierra la mano. */
export function seguir(j: Juego, tejos: Tejo[]): { juego: Juego; cierre: Cierre | null } {
    const quietos = tejos.map((t) => ({ ...t, vx: 0, vy: 0, vz: 0 })), tiros = j.tiros + 1;
    if (quietos.length < POR_MANO * 2) return { juego: { ...j, tejos: quietos, turno: (1 - j.turno) as 0 | 1, tiros }, cierre: null };
    const cierre = contar(quietos), puntos: [number, number] = [j.puntos[0] + cierre.suma[0], j.puntos[1] + cierre.suma[1]];
    const gana = Math.max(...puntos) >= META && puntos[0] !== puntos[1] ? (puntos[0] > puntos[1] ? 0 : 1) : null;
    // Abre la mano siguiente quien ganó esta; si nadie sumó más, se alterna.
    const abre = cierre.suma[0] === cierre.suma[1] ? ((1 - j.abre) as 0 | 1) : cierre.suma[0] > cierre.suma[1] ? 0 : 1;
    return { juego: { ...j, tejos: quietos, puntos, turno: abre, abre, mano: gana === null ? j.mano + 1 : j.mano, tiros, gana }, cierre };
}
/** Al lanzar el primero de la mano siguiente se retiran los cuatro anteriores. */
export const enCancha = (j: Juego): Tejo[] => (j.tejos.length >= POR_MANO * 2 ? [] : j.tejos);
export const porLanzar = (j: Juego, quien: 0 | 1): number => (j.gana !== null ? 0 : POR_MANO - enCancha(j).filter((t) => t.de === quien).length);

/** Lanza y deja correr hasta que todo se detiene (el bot y las pruebas). */
export function simular(tejos: Tejo[], de: 0 | 1, v: V3): Tejo[] {
    const t = [...tejos.map((x) => ({ ...x })), enMano(de, v)], s: Suceso[] = []; for (let i = 0; i < 240 * 8 && paso(t, s); i++) s.length = 0; return t;
}
