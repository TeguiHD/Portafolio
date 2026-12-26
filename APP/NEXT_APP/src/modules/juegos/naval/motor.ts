/**
 * Batalla naval: dos mares de 10 × 10 y cinco barcos por lado. Quien acierta sigue disparando. Una partida es una lista de jugadas en
 * que se alterna un lado y otro, igual contra el bot que por enlace: primero cada quien se compromete con sus barcos (sin
 * mostrarlos), después van tiro, respuesta y, si fue agua, el pase; al final los dos los muestran y se revisa que calcen. Sin DOM.
 */
export const LADO = 10, CASILLAS = 100;
export const BARCOS = [{ nombre: "el buque escuela", largo: 5 }, { nombre: "la fragata", largo: 4 }, { nombre: "el rompehielos", largo: 3 }, { nombre: "el submarino", largo: 3 }, { nombre: "la lancha", largo: 2 }] as const;
/** El lugar de cada barco: la casilla de su punta × 2, más 1 si va hacia abajo. */
export type Flota = readonly number[];
export type Lado = 0 | 1;

export const casillas = (barco: number, lugar: number): number[] => Array.from({ length: BARCOS[barco]!.largo }, (_, k) => (lugar >> 1) + k * (lugar & 1 ? LADO : 1));
export const cabe = (barco: number, lugar: number) => { const c = lugar >> 1, l = BARCOS[barco]!.largo; return Number.isInteger(lugar) && lugar >= 0 && lugar < CASILLAS * 2 && (lugar & 1 ? Math.floor(c / LADO) + l <= LADO : (c % LADO) + l <= LADO); };
export function esFlota(f: Flota): boolean { if (f.length !== BARCOS.length || !f.every((l, i) => cabe(i, l))) return false; const todas = f.flatMap((l, i) => casillas(i, l)); return new Set(todas).size === todas.length; }
/** El lugar libre más cercano para ese barco, sin tocar los demás; null si con ese sentido no cabe en ninguna parte. */
export function acomodar(f: Flota, barco: number, fila: number, columna: number, abajo: boolean): number | null {
    const ocupadas = new Set(f.flatMap((l, i) => (i === barco ? [] : casillas(i, l)))); let mejor: number | null = null, menos = Infinity;
    for (let c = 0; c < CASILLAS; c++) { const l = c * 2 + (abajo ? 1 : 0); if (!cabe(barco, l) || casillas(barco, l).some((x) => ocupadas.has(x))) continue; const d = Math.hypot(Math.floor(c / LADO) - fila, (c % LADO) - columna); if (d < menos) { menos = d; mejor = l; } }
    return mejor;
}
export function flotaAlAzar(azar: () => number): Flota {
    const f: number[] = [], ocupadas = new Set<number>();
    for (let i = 0; i < BARCOS.length; i++) for (;;) { const l = Math.floor(azar() * CASILLAS * 2); if (!cabe(i, l)) continue; const c = casillas(i, l); if (c.some((x) => ocupadas.has(x))) continue; c.forEach((x) => ocupadas.add(x)); f.push(l); break; }
    return f;
}

// ——— La partida ———
export interface Mar {
    /** Lo que se sabe de cada casilla a la que dispararon: agua (0) o tocado (1). */
    tiros: ReadonlyMap<number, 0 | 1>;
    /** Los hundidos, con su lugar. */
    hundidos: ReadonlyMap<number, number>;
}
export type Espera = "compromiso" | "tiro" | "respuesta" | "pase" | "muestra" | "nada";
export interface Estado {
    /** El mar de cada lado, con lo que le dispararon. */
    mares: readonly [Mar, Mar];
    /** A quién le toca la jugada que sigue, y cuál es. */
    turno: Lado; espera: Espera;
    /** El último tiro: en qué mar cayó y dónde. */
    ultimo: { mar: Lado; casilla: number } | null;
    gana: Lado | null;
    compromisos: readonly (string | null)[]; muestras: readonly (string | null)[];
}
const COMPROMISO = /^c[0-9a-f]{40}$/, MUESTRA = /^m(\d{1,3}(?:-\d{1,3}){4})-([a-z0-9]{16})$/, HUNDIDO = /^h([0-4])-(\d{1,3})$/;
/** Recorre las jugadas; el lado 0 hace la primera. Null si alguna no vale. */
export function leer(jugadas: readonly string[]): Estado | null {
    const mares: [{ tiros: Map<number, 0 | 1>; hundidos: Map<number, number> }, { tiros: Map<number, 0 | 1>; hundidos: Map<number, number> }] = [{ tiros: new Map(), hundidos: new Map() }, { tiros: new Map(), hundidos: new Map() }];
    const compromisos: (string | null)[] = [null, null], muestras: (string | null)[] = [null, null]; let espera: Espera = "compromiso", ultimo: Estado["ultimo"] = null, gana: Lado | null = null, cuantas = 0;
    for (const [i, j] of jugadas.entries()) {
        const q = (i % 2) as Lado, otro = (1 - q) as Lado;
        if (espera === "compromiso") { if (!COMPROMISO.test(j)) return null; compromisos[q] = j; if (++cuantas === 2) espera = "tiro"; }
        else if (espera === "tiro") { const c = Number(j); if (!/^\d{1,2}$/.test(j) || mares[otro].tiros.has(c)) return null; ultimo = { mar: otro, casilla: c }; espera = "respuesta"; }
        else if (espera === "respuesta") {
            const m = mares[q], c = ultimo!.casilla, h = HUNDIDO.exec(j);
            if (j === "a") { m.tiros.set(c, 0); espera = "pase"; }
            else if (j === "t") { m.tiros.set(c, 1); espera = "tiro"; }
            else if (h) {
                const b = Number(h[1]), l = Number(h[2]); if (m.hundidos.has(b) || !cabe(b, l)) return null; m.tiros.set(c, 1); const suyas = casillas(b, l);
                if (!suyas.includes(c) || suyas.some((x) => m.tiros.get(x) !== 1) || [...m.hundidos].some(([k, v]) => casillas(k, v).some((x) => suyas.includes(x)))) return null;
                m.hundidos.set(b, l); if (m.hundidos.size === BARCOS.length) { gana = otro; espera = "muestra"; cuantas = 0; } else espera = "tiro";
            } else return null;
        }
        else if (espera === "pase") { if (j !== "p") return null; espera = "tiro"; }
        else if (espera === "muestra") { if (!MUESTRA.test(j)) return null; muestras[q] = j; if (++cuantas === 2) espera = "nada"; }
        else return null;
    }
    return { mares, turno: (jugadas.length % 2) as Lado, espera, ultimo, gana, compromisos, muestras };
}
/** Lo que contesta quien tiene esos barcos al último tiro. */
export function responder(f: Flota, e: Estado): string {
    const c = e.ultimo!.casilla, b = f.findIndex((l, i) => casillas(i, l).includes(c)); if (b < 0) return "a";
    const m = e.mares[e.ultimo!.mar]; return casillas(b, f[b]!).every((x) => x === c || m.tiros.get(x) === 1) ? `h${b}-${f[b]}` : "t";
}

// ——— El compromiso ———
export const nuevaSal = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => "abcdefghijklmnopqrstuvwxyz234567"[x % 32]).join("");
export const mostrar = (f: Flota, sal: string) => `m${f.join("-")}-${sal}`;
export async function comprometer(f: Flota, sal: string): Promise<string> { const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(mostrar(f, sal)))); return `c${Array.from(h.slice(0, 20), (b) => b.toString(16).padStart(2, "0")).join("")}`; }
export function flotaDe(muestra: string | null | undefined): Flota | null { const m = MUESTRA.exec(muestra ?? ""); if (!m) return null; const f = m[1]!.split("-").map(Number); return esFlota(f) ? f : null; }
/** ¿Los barcos que mostró son los que comprometió, y calzan con todo lo que respondió? */
export async function calza(e: Estado, lado: Lado): Promise<boolean> {
    const t = e.muestras[lado], f = flotaDe(t); if (!t || !f) return false;
    const partes = t.slice(1).split("-"); if ((await comprometer(f, partes[5]!)) !== e.compromisos[lado]) return false;
    const suyas = new Set(f.flatMap((l, i) => casillas(i, l))), m = e.mares[lado];
    return [...m.tiros].every(([c, r]) => suyas.has(c) === (r === 1)) && [...m.hundidos].every(([b, l]) => f[b] === l) && f.every((l, b) => m.hundidos.has(b) || casillas(b, l).some((c) => !m.tiros.has(c)));
}

// ——— El bot ———
export type NivelNaval = "facil" | "medio" | "dificil";
const juntas = (c: number) => [c % LADO ? c - 1 : -1, c % LADO < LADO - 1 ? c + 1 : -1, c - LADO, c + LADO].filter((x) => x >= 0 && x < CASILLAS);
/** Dónde dispara, sabiendo solo lo que se ve de ese mar. */
export function apuntar(m: Mar, nivel: NivelNaval, azar: () => number): number {
    const libres = Array.from({ length: CASILLAS }, (_, c) => c).filter((c) => !m.tiros.has(c)), elige = (l: number[]) => l[Math.floor(azar() * l.length)]!, hundidas = new Set([...m.hundidos].flatMap(([b, l]) => casillas(b, l)));
    const heridas = [...m.tiros].filter(([c, r]) => r === 1 && !hundidas.has(c)).map(([c]) => c), cerca = libres.filter((c) => juntas(c).some((x) => heridas.includes(x)));
    if (nivel === "facil") return elige(cerca.length && azar() < 0.55 ? cerca : libres);
    if (nivel === "medio") {
        // Con dos tocadas en línea sigue la línea; si no, prueba alrededor; y cuando busca, salta una casilla por medio.
        const linea = cerca.filter((c) => [1, -1, LADO, -LADO].some((d) => heridas.includes(c + d) && heridas.includes(c + 2 * d) && juntas(c).includes(c + d) && juntas(c + d).includes(c + 2 * d)));
        const pares = libres.filter((c) => (Math.floor(c / LADO) + c) % 2 === 0); return elige(linea.length ? linea : cerca.length ? cerca : pares.length ? pares : libres);
    }
    // Cuenta en cuántas formas podría estar cada barco que falta y va a la casilla que más se repite.
    const peso = new Float64Array(CASILLAS), agua = new Set([...m.tiros].filter(([, r]) => r === 0).map(([c]) => c));
    for (let b = 0; b < BARCOS.length; b++) if (!m.hundidos.has(b)) for (let l = 0; l < CASILLAS * 2; l++) {
        if (!cabe(b, l)) continue; const cs = casillas(b, l); if (cs.some((c) => agua.has(c) || hundidas.has(c))) continue;
        const toca = cs.filter((c) => heridas.includes(c)).length; if (heridas.length && !toca) continue; const v = heridas.length ? 40 ** toca : 1; for (const c of cs) if (!m.tiros.has(c)) peso[c]! += v;
    }
    const mas = Math.max(...peso); return mas ? elige(libres.filter((c) => peso[c]! >= mas * 0.999)) : elige(libres);
}
export const nombre = (c: number) => `${"ABCDEFGHIJ"[Math.floor(c / LADO)]}${(c % LADO) + 1}`;
