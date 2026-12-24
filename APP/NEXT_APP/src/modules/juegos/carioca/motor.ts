/**
 * La carioca como se juega en Chile: dos barajas inglesas con cuatro comodines, doce cartas por persona y una tarea distinta en
 * cada ronda. Quien la junta «se baja», y desde el turno siguiente bota sus cartas en los juegos de cualquiera. No usa el DOM:
 * corre igual en la página, en el bot y en el equipo de quien reparte por enlace.
 *
 * Una carta es un número de 0 a 107: las dos barajas seguidas (52 y 52) y al final los comodines.
 */
export const CARTAS = 108, REPARTE = 12, MIN = 2, MAX = 4;
export const esComodin = (c: number) => c >= 104;
/** De 1 (as) a 13 (rey); 0 si es comodín. */
export const valor = (c: number) => (esComodin(c) ? 0 : (c % 13) + 1);
/** 0 corazón, 1 pica, 2 diamante, 3 trébol; −1 si es comodín. */
export const pinta = (c: number) => (esComodin(c) ? -1 : Math.floor((c % 52) / 13));
export const puntos = (c: number) => { const v = valor(c); return v === 0 ? 30 : v === 1 ? 20 : v > 10 ? 10 : v; };
export const suma = (cs: readonly number[]) => cs.reduce((a, c) => a + puntos(c), 0);

export type Clase = "trio" | "escala" | "sucia";
export const LARGO: Record<Clase, number> = { trio: 3, escala: 4, sucia: 13 };
export interface Ronda { nombre: string; pide: readonly Clase[] }
const r = (nombre: string, t: number, e: number): Ronda => ({ nombre, pide: [...Array<Clase>(t).fill("trio"), ...Array<Clase>(e).fill("escala")] });
export const RONDAS: readonly Ronda[] = [
    r("Dos tríos", 2, 0), r("Un trío y una escala", 1, 1), r("Dos escalas", 0, 2), r("Tres tríos", 3, 0), r("Dos tríos y una escala", 2, 1), r("Un trío y dos escalas", 1, 2), r("Tres escalas", 0, 3), r("Cuatro tríos", 4, 0),
    { nombre: "Escala sucia", pide: ["sucia"] },
];
/** Cuántas rondas se juegan. */
export type Largo = "corta" | "media" | "completa";
export const CUANTAS: Record<Largo, number> = { corta: 3, media: 6, completa: RONDAS.length };

export interface Juego { clase: Clase; cartas: number[]; de: number }
export type Paso = "roba" | "bota" | "ronda" | "fin";
export interface Mesa {
    ronda: number; hasta: number; paso: Paso; turno: number; parte: number;
    manos: number[][]; mazo: number[]; pozo: number[]; juegos: Juego[];
    /** En qué vuelta se bajó cada quien; −1 si todavía no. */
    bajo: number[]; vuelta: number;
    /** Lo que acaba de robar quien juega, y si vino del pozo: esa no se puede devolver al tiro. */
    robada: number; delPozo: boolean;
    /** Puntos de cada ronda, por persona. */
    cuentas: number[][]; gano: number;
    /** Turnos jugados en la ronda: evita una ronda eterna. */
    turnos: number;
}
export type Azar = () => number;
export function barajar(cs: number[], azar: Azar): number[] { const a = [...cs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; }

export function repartir(personas: number, ronda: number, hasta: number, parte: number, cuentas: number[][], azar: Azar): Mesa {
    const mazo = barajar(Array.from({ length: CARTAS }, (_, i) => i), azar), manos = Array.from({ length: personas }, () => mazo.splice(-REPARTE));
    // La primera del pozo nunca es un comodín.
    let i = mazo.length - 1; while (esComodin(mazo[i]!)) i--;
    const pozo = mazo.splice(i, 1);
    return { ronda, hasta, paso: "roba", turno: parte, parte, manos, mazo, pozo, juegos: [], bajo: Array<number>(personas).fill(-1), vuelta: 0, robada: -1, delPozo: false, cuentas, gano: -1, turnos: 0 };
}
export const nueva = (personas: number, largo: Largo, parte: number, azar: Azar): Mesa => repartir(personas, 0, CUANTAS[largo], parte, Array.from({ length: personas }, () => []), azar);

// ——— Qué es un trío y qué es una escala ———
const PASA = 13;
/** En qué valor parte una escala ya ordenada; 0 si no lo es. La escala puede dar la vuelta: Q, K, A, 2. */
export function parteEn(cs: readonly number[], clase: Clase = "escala"): number {
    if (cs.length > PASA) return 0;
    const i = cs.findIndex((c) => !esComodin(c)); if (i < 0) return 0;
    const p = pinta(cs[i]!), v0 = ((valor(cs[i]!) - 1 - i + PASA * 2) % PASA) + 1;
    for (let k = 0; k < cs.length; k++) { const c = cs[k]!; if (esComodin(c)) { if (k && esComodin(cs[k - 1]!)) return 0; continue; } if ((clase === "escala" && pinta(c) !== p) || valor(c) !== ((v0 - 1 + k) % PASA) + 1) return 0; }
    return v0;
}
/** Un juego recién bajado: del largo justo y con un comodín a lo más. */
export function vale(clase: Clase, cs: readonly number[]): boolean {
    if (cs.length !== LARGO[clase] || cs.filter(esComodin).length > 1 || new Set(cs).size !== cs.length) return false;
    if (clase === "trio") { const v = cs.filter((c) => !esComodin(c)).map(valor); return v.every((x) => x === v[0]); }
    const de = parteEn(cs, clase); return clase === "sucia" ? de === 1 : de > 0;
}
/** Ordena cartas sueltas para que formen ese juego, o nada si no lo forman. */
export function armar(clase: Clase, cs: readonly number[]): number[] | null {
    if (cs.length !== LARGO[clase]) return null;
    if (clase === "trio") return vale("trio", cs) ? [...cs].sort((a, b) => a - b) : null;
    const j = cs.filter(esComodin), n = cs.filter((c) => !esComodin(c)); if (j.length > 1 || !n.length) return null;
    const donde = new Map(n.map((c) => [valor(c), c])); if (donde.size !== n.length) return null;
    for (let de = 1; de <= (clase === "sucia" ? 1 : PASA); de++) {
        const s: number[] = []; let falta = 0;
        for (let k = 0; k < LARGO[clase]; k++) { const c = donde.get(((de - 1 + k) % PASA) + 1); if (c === undefined) { falta++; s.push(j[0] ?? -1); } else s.push(c); }
        if (falta === j.length && !s.includes(-1) && vale(clase, s)) return s;
    }
    return null;
}
/** Dónde calza una carta en un juego de la mesa: al principio, al final o en ninguna parte. */
export function calza(j: Juego, c: number): "antes" | "despues" | null {
    if (j.clase === "sucia") return null;
    if (j.clase === "trio") return esComodin(c) ? (j.cartas.some(esComodin) ? null : "despues") : valor(c) === valor(j.cartas.find((x) => !esComodin(x))!) ? "despues" : null;
    if (j.cartas.length >= PASA) return null;
    if (parteEn([...j.cartas, c])) return "despues";
    return parteEn([c, ...j.cartas]) ? "antes" : null;
}

// ——— Jugar ———
export type Jugada = { que: "mazo" } | { que: "pozo" } | { que: "baja"; juegos: number[][] } | { que: "pega"; carta: number; juego: number } | { que: "bota"; carta: number };
const copia = (m: Mesa): Mesa => ({ ...m, manos: m.manos.map((x) => [...x]), mazo: [...m.mazo], pozo: [...m.pozo], juegos: m.juegos.map((j) => ({ ...j, cartas: [...j.cartas] })), bajo: [...m.bajo], cuentas: m.cuentas.map((x) => [...x]) });
export const tarea = (m: Pick<Mesa, "ronda">): readonly Clase[] => RONDAS[m.ronda]!.pide;
/** Ya se bajó en una vuelta anterior: puede botar cartas en los juegos de la mesa. */
export const puedePegar = (m: Mesa, p = m.turno) => m.bajo[p]! >= 0 && m.bajo[p]! < m.vuelta;
export const TOPE_TURNOS = 400;

function cerrarRonda(n: Mesa, quien: number, azar: Azar | null): Mesa {
    void azar; n.gano = quien; n.manos.forEach((x, p) => n.cuentas[p]!.push(suma(x))); n.paso = n.ronda + 1 >= n.hasta ? "fin" : "ronda"; return n;
}
/** Lo que se puede botar: ni comodines ni la que se acaba de sacar del pozo, salvo que no quede otra. Siempre hay algo. */
export function botables(m: Mesa): number[] { const mano = m.manos[m.turno]!, comunes = mano.filter((c) => !esComodin(c)), otras = m.delPozo ? comunes.filter((c) => c !== m.robada) : comunes; return otras.length ? otras : comunes.length ? comunes : mano; }
/** Lo que resulta de una jugada, o el motivo por el que no se puede. */
export function jugar(m: Mesa, j: Jugada, azar: Azar): Mesa | string {
    const p = m.turno, mano = m.manos[p]!;
    if (j.que === "mazo" || j.que === "pozo") {
        if (m.paso !== "roba") return "Ya sacaste una carta. Ahora bota una.";
        if (j.que === "pozo" && !m.pozo.length) return "El pozo está vacío.";
        const n = copia(m); let c: number;
        if (j.que === "pozo") c = n.pozo.pop()!;
        else {
            // Se acabó el mazo: el pozo se revuelve y queda su última carta a la vista.
            if (!n.mazo.length) { const arriba = n.pozo.pop()!; n.mazo = barajar(n.pozo, azar); n.pozo = [arriba]; }
            if (!n.mazo.length) return "No quedan cartas en el mazo. Saca del pozo.";
            c = n.mazo.pop()!;
        }
        n.manos[p]!.push(c); n.robada = c; n.delPozo = j.que === "pozo"; n.paso = "bota"; return n;
    }
    if (m.paso !== "bota") return "Primero saca una carta del mazo o del pozo.";
    if (j.que === "baja") {
        if (m.bajo[p]! >= 0) return "Ya te bajaste en esta ronda.";
        const pide = tarea(m), usadas = j.juegos.flat(); if (j.juegos.length !== pide.length) return "Falta para lo que pide la ronda.";
        if (new Set(usadas).size !== usadas.length || usadas.some((c) => !mano.includes(c))) return "Esas cartas no están en tu mano.";
        for (let i = 0; i < pide.length; i++) if (!vale(pide[i]!, j.juegos[i]!)) return "Esas cartas no forman lo que pide la ronda.";
        const n = copia(m); n.manos[p] = mano.filter((c) => !usadas.includes(c)); j.juegos.forEach((cs, i) => n.juegos.push({ clase: pide[i]!, cartas: [...cs], de: p })); n.bajo[p] = n.vuelta;
        return n.manos[p]!.length ? n : cerrarRonda(n, p, null);
    }
    if (!mano.includes(j.carta)) return "Esa carta no está en tu mano.";
    if (j.que === "pega") {
        if (m.bajo[p]! < 0) return "Primero tienes que bajarte.";
        if (!puedePegar(m)) return "Te acabas de bajar: desde el próximo turno puedes botar cartas en la mesa.";
        const g = m.juegos[j.juego], lado = g && calza(g, j.carta); if (!g || !lado) return "Esa carta no calza ahí.";
        const n = copia(m), h = n.juegos[j.juego]!; if (lado === "antes") h.cartas.unshift(j.carta); else h.cartas.push(j.carta); n.manos[p] = mano.filter((c) => c !== j.carta);
        return n.manos[p]!.length ? n : cerrarRonda(n, p, null);
    }
    if (!botables(m).includes(j.carta)) return esComodin(j.carta) ? "Un comodín no se bota." : "La que sacaste del pozo no se devuelve en el mismo turno.";
    const n = copia(m); n.manos[p] = mano.filter((c) => c !== j.carta); n.pozo.push(j.carta); n.robada = -1; n.delPozo = false; n.turnos++;
    if (!n.manos[p]!.length) return cerrarRonda(n, p, null);
    n.turno = (p + 1) % n.manos.length; if (n.turno === n.parte) n.vuelta++; n.paso = "roba";
    return n.turnos >= TOPE_TURNOS ? cerrarRonda(n, -1, null) : n;
}
export function siguienteRonda(m: Mesa, azar: Azar): Mesa { return m.paso !== "ronda" ? m : repartir(m.manos.length, m.ronda + 1, m.hasta, (m.parte + 1) % m.manos.length, m.cuentas, azar); }
export const totales = (m: Pick<Mesa, "cuentas">) => m.cuentas.map((x) => x.reduce((a, b) => a + b, 0));
/** Quiénes van ganando: menos puntos; si empatan, quien cerró más rondas. */
export function ganadores(m: Pick<Mesa, "cuentas">): number[] { const t = totales(m), ceros = m.cuentas.map((x) => x.filter((v) => !v).length), men = Math.min(...t), emp = t.flatMap((v, i) => (v === men ? [i] : [])), mas = Math.max(...emp.map((i) => ceros[i]!)); return emp.filter((i) => ceros[i] === mas); }

// ——— Mirar la mano ———
/** Agrupa las cartas para verlas: por pinta y valor, o por valor. */
export const ordenar = (cs: readonly number[], por: "pinta" | "valor") => [...cs].sort((a, b) => (por === "pinta" ? (pinta(a) + 9) % 9 - (pinta(b) + 9) % 9 || valor(a) - valor(b) : (valor(a) || 99) - (valor(b) || 99) || pinta(a) - pinta(b)) || a - b);
/** Todos los juegos de una clase que se pueden armar con la mano, con y sin comodín, sin repetir los que son iguales a la vista. */
export function posibles(clase: Clase, mano: readonly number[]): number[][] {
    const com = mano.find(esComodin), sale: number[][] = [], naturales = mano.filter((c) => !esComodin(c));
    if (clase === "trio") {
        const por = new Map<number, number[]>(); for (const c of naturales) por.set(valor(c), [...(por.get(valor(c)) ?? []), c]);
        for (const cs of por.values()) { for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) { for (let c = b + 1; c < cs.length; c++) sale.push([cs[a]!, cs[b]!, cs[c]!]); if (com !== undefined) sale.push([cs[a]!, cs[b]!, com]); } }
        return sale;
    }
    const largo = LARGO[clase], pintas = clase === "sucia" ? [-1] : [0, 1, 2, 3];
    for (const p of pintas) {
        const hay = new Map<number, number>(); for (const c of naturales) if ((p < 0 || pinta(c) === p) && !hay.has(valor(c))) hay.set(valor(c), c);
        for (let de = 1; de <= (clase === "sucia" ? 1 : PASA); de++) {
            const cs = Array.from({ length: largo }, (_, k) => hay.get(((de - 1 + k) % PASA) + 1)), faltan = cs.filter((c) => c === undefined).length;
            if (!faltan) sale.push(cs as number[]);
            if (com !== undefined) { if (faltan === 1) sale.push(cs.map((c) => c ?? com)); else if (!faltan) for (let k = 0; k < largo; k++) sale.push(cs.map((c, i) => (i === k ? com : c!))); }
        }
    }
    return sale;
}
/** Con qué bajarse, si se puede: prefiere gastar menos comodines y dejar en la mano pocos puntos. */
export function bajada(pide: readonly Clase[], mano: readonly number[]): number[][] | null {
    let mejor: number[][] | null = null, nota = Infinity, pasos = 0;
    const seguir = (i: number, quedan: number[], van: number[][], previo: number) => {
        if (pasos++ > 6000) return;
        if (i === pide.length) { const q = suma(quedan) + quedan.filter(esComodin).length * -45; if (q < nota) { nota = q; mejor = van; } return; }
        const ops = posibles(pide[i]!, quedan);
        // Dos juegos iguales en otro orden son la misma bajada: el siguiente de la misma clase parte después.
        for (let k = 0; k < ops.length; k++) { const cs = ops[k]!, marca = Math.min(...cs.filter((c) => !esComodin(c))); if (i && pide[i] === pide[i - 1] && marca < previo) continue; seguir(i + 1, quedan.filter((c) => !cs.includes(c)), [...van, cs], marca); }
    };
    seguir(0, [...mano], [], -1); return mejor;
}
