import { azarCon, barajar, semillaDe } from "../comun/azar";

/**
 * ¿Me deja en la esquina?: dos colectivos, cada uno con un pasajero que va a un lugar del recorrido del otro. En cada turno
 * se mueven los dos, primero el 1 y después el 2. Si coinciden al terminar un turno en un paradero de combinación, los
 * pasajeros se cambian. Sin DOM.
 */
export interface Lugar { nombre: string; x: number; y: number }
export type Calle = readonly [number, number];
export interface Cierre { a: number; b: number; /** En qué turno no se puede pasar (el primero es el 1). */ turno: number }
export interface NivelColectivo {
    turnos: number;
    lugares: Lugar[];
    /** Por dónde puede andar cada colectivo; las calles son de ida y vuelta. */
    recorridos: [Calle[], Calle[]];
    cierres: Cierre[];
    inicios: [number, number];
    /** El pasajero 0 parte en el colectivo 0 y el 1 en el 1. El plazo es el último turno en que sirve llegar. */
    pasajeros: [Pasajero, Pasajero];
    paraderos: number[];
}
export interface Pasajero { destino: number; plazo: number }
export type NivelGuardable = NivelColectivo & { semilla: number };
export type Auto = 0 | 1;
export interface Instante {
    posiciones: [number, number];
    /** Qué pasajero lleva cada colectivo. */
    lleva: [number | null, number | null];
    /** En qué turno llegó cada pasajero. */
    llegadas: [number | null, number | null];
    /** Si en este turno se cambiaron. */
    cambio: boolean;
    gana: boolean;
}

const misma = (c: Calle, a: number, b: number) => (c[0] === a && c[1] === b) || (c[0] === b && c[1] === a);
/** Si el colectivo puede pasar de un lugar a otro (o quedarse) durante ese turno. */
export function puedeIr(n: NivelColectivo, auto: Auto, de: number, a: number, turno: number): boolean {
    if (de === a) return true;
    return n.recorridos[auto].some((c) => misma(c, de, a)) && !n.cierres.some((c) => c.turno === turno && misma([c.a, c.b], de, a));
}
export const opciones = (n: NivelColectivo, auto: Auto, de: number, turno: number): number[] => n.lugares.map((_, i) => i).filter((i) => puedeIr(n, auto, de, i, turno));

type Estado = Pick<Instante, "lleva" | "llegadas"> & { cambiados: boolean };
/** Lo que pasa al terminar un turno: primero el cambio y después las llegadas. */
function cerrar(n: NivelColectivo, e: Estado, pos: readonly [number, number], turno: number): Estado & { cambio: boolean } {
    const cambio = !e.cambiados && pos[0] === pos[1] && n.paraderos.includes(pos[0]);
    const lleva: Estado["lleva"] = cambio ? [e.lleva[1], e.lleva[0]] : [...e.lleva], llegadas: Estado["llegadas"] = [...e.llegadas];
    for (const v of [0, 1] as const) {
        const p = lleva[v];
        if (p !== null && n.pasajeros[p].destino === pos[v] && turno <= n.pasajeros[p].plazo) { llegadas[p as Auto] = turno; lleva[v] = null; }
    }
    return { lleva, llegadas, cambiados: e.cambiados || cambio, cambio };
}
const INICIO: Estado = { lleva: [0, 1], llegadas: [null, null], cambiados: false };
/** Los instantes de una partida, del turno 0 en adelante. Si a un plan le faltan turnos, ese colectivo espera. */
export function simular(n: NivelColectivo, a: readonly number[], b: readonly number[], hasta = n.turnos): Instante[] {
    const en = (plan: readonly number[], auto: Auto, t: number) => plan[Math.min(t, plan.length - 1)] ?? n.inicios[auto];
    let e: Estado & { cambio: boolean } = { ...INICIO, cambio: false };
    const salida: Instante[] = [];
    for (let t = 0; t <= hasta; t++) {
        const pos: [number, number] = [en(a, 0, t), en(b, 1, t)];
        if (t) e = cerrar(n, e, pos, t);
        salida.push({ posiciones: pos, lleva: e.lleva, llegadas: e.llegadas, cambio: t > 0 && e.cambio, gana: e.llegadas.every((x) => x !== null) });
    }
    return salida;
}

interface Nodo { pos: [number, number]; e: Estado; caminos: number; movidas: number; antes: Nodo | null }
/** Recorre todos los estados turno por turno, respetando lo que ya esté planificado. Devuelve cuántas partidas ganan y la mejor: termina antes y se mueve menos. */
function explorar(n: NivelColectivo, pa: readonly number[] = [], pb: readonly number[] = []): { total: number; mejor: Nodo | null; turno: number } {
    let capa = new Map<string, Nodo>([["", { pos: [...n.inicios], e: INICIO, caminos: 1, movidas: 0, antes: null }]]);
    let total = 0, mejor: Nodo | null = null, turno = 0;
    for (let t = 1; t <= n.turnos && capa.size; t++) {
        const otra = new Map<string, Nodo>();
        for (const x of capa.values()) {
            const de = (auto: Auto, plan: readonly number[]) => (plan.length > t ? [plan[t]].filter((y) => puedeIr(n, auto, x.pos[auto], y, t)) : opciones(n, auto, x.pos[auto], t));
            for (const a of de(0, pa)) for (const b of de(1, pb)) {
                const c = cerrar(n, x.e, [a, b], t), movidas = x.movidas + Number(a !== x.pos[0]) + Number(b !== x.pos[1]);
                const y: Nodo = { pos: [a, b], e: c, caminos: x.caminos, movidas, antes: x };
                if (c.llegadas.every((l) => l !== null)) { total += x.caminos; if (!mejor || (turno === t && movidas < mejor.movidas)) { mejor = y; turno = t; } continue; }
                // Lo que ya no puede ganar no sigue: alguien sin llegar y con su plazo vencido.
                if (c.llegadas.some((l, p) => l === null && n.pasajeros[p].plazo <= t)) continue;
                const k = `${a},${b},${c.cambiados},${c.lleva},${c.llegadas.map((l) => l !== null)}`, z = otra.get(k);
                if (!z) otra.set(k, y);
                else { const suma = z.caminos + y.caminos; if (movidas < z.movidas) otra.set(k, { ...y, caminos: suma }); else z.caminos = suma; }
            }
        }
        capa = otra;
    }
    return { total, mejor, turno };
}
const planes = (x: Nodo | null): [number[], number[]] | null => {
    if (!x) return null;
    const r: [number[], number[]] = [[], []];
    for (let y: Nodo | null = x; y; y = y.antes) { r[0].unshift(y.pos[0]); r[1].unshift(y.pos[1]); }
    return r;
};
/** Cuántas partidas distintas ganan. Cada una se cuenta hasta el turno en que llega el último pasajero. */
export const contar = (n: NivelColectivo) => explorar(n).total;
/** La mejor partida: un plan por colectivo, con la posición en cada turno. */
export const resolver = (n: NivelColectivo) => planes(explorar(n).mejor);
/** La mejor forma de seguir desde lo planificado, o null si por ahí ya no se llega. */
export const resolverDesde = (n: NivelColectivo, a: readonly number[], b: readonly number[]) => planes(explorar(n, a, b).mejor);

// ——— Las jugadas ———
/** Dónde ha estado cada colectivo, desde el turno 0. */
export type Planes = [number[], number[]];
/** A cuál le toca moverse. */
export const leToca = (p: Planes): Auto => (p[0].length > p[1].length ? 1 : 0);
/** Cuántos turnos van completos: con los dos ya movidos. */
export const turnosHechos = (p: Planes) => p[1].length - 1;
/** Cómo están las cosas al terminar el último turno completo. */
export const comoVan = (n: NivelColectivo, p: Planes) => simular(n, p[0], p[1], turnosHechos(p)).at(-1)!;
const mueve = (p: Planes, a: number): Planes => (leToca(p) ? [p[0], [...p[1], a]] : [[...p[0], a], p[1]]);
/** Al que le toca ya dejó a su pasajero: no tiene nada más que hacer. */
const libre = (n: NivelColectivo, p: Planes) => { const e = comoVan(n, p); return !e.gana && turnosHechos(p) < n.turnos && e.lleva[leToca(p)] === null; };
/** Mueve al que le toca. El que ya terminó espera solo, para no pedir jugadas que no cambian nada. */
export function jugar(n: NivelColectivo, p: Planes, destino: number): Planes {
    let r = mueve(p, destino);
    while (libre(n, r)) r = mueve(r, r[leToca(r)].at(-1)!);
    return r;
}
/** Vuelve a la última jugada que se eligió. */
export function deshacer(n: NivelColectivo, p: Planes): Planes {
    let r = p;
    do { if (r[0].length < 2) return r; r = leToca(r) ? [r[0].slice(0, -1), r[1]] : [r[0], r[1].slice(0, -1)]; } while (libre(n, r));
    return r;
}

// ——— Niveles ———
export type ModoColectivo = "facil" | "medio" | "dificil";
export const MODO_DEL_DIA: ModoColectivo = "medio";
export const MODOS_COLECTIVO: Record<ModoColectivo, { turnos: [number, number]; columnas: number; filas: number; calles: number; cierres: number; soluciones: number }> = {
    facil: { turnos: [3, 4], columnas: 3, filas: 3, calles: 5, cierres: 0, soluciones: 6 },
    medio: { turnos: [4, 6], columnas: 4, filas: 3, calles: 7, cierres: 1, soluciones: 6 },
    dificil: { turnos: [5, 8], columnas: 4, filas: 4, calles: 9, cierres: 3, soluciones: 4 },
};
const NOMBRES = ["Florería", "Plaza", "Taller", "Oficina", "Esquina", "Consultorio", "Kiosco", "Liceo", "Feria", "Panadería", "Biblioteca", "Cancha", "Correo", "Mirador", "Terminal", "Farmacia"];

/** Un recorrido conexo al azar: crece calle por calle desde un lugar. */
function recorrido(calles: Calle[], cuantas: number, azar: () => number): Calle[] {
    const mias: Calle[] = [barajar([...calles], azar)[0]], toca = new Set<number>(mias[0]);
    while (mias.length < cuantas) {
        const c = barajar(calles.filter((x) => !mias.includes(x) && (toca.has(x[0]) || toca.has(x[1]))), azar)[0];
        if (!c) break;
        mias.push(c); toca.add(c[0]); toca.add(c[1]);
    }
    return mias;
}
/** Un intento con este azar, o null si el nivel no tiene gracia. */
export function generar(modo: ModoColectivo, azar: () => number): NivelColectivo | null {
    const m = MODOS_COLECTIVO[modo], n = m.columnas * m.filas, calles: Calle[] = [];
    for (let i = 0; i < n; i++) { if ((i + 1) % m.columnas) calles.push([i, i + 1]); if (i + m.columnas < n) calles.push([i, i + m.columnas]); }
    const nombres = barajar([...NOMBRES], azar), lugares = Array.from({ length: n }, (_, i): Lugar => ({ nombre: nombres[i], x: i % m.columnas, y: Math.floor(i / m.columnas) }));
    const rs = [recorrido(calles, m.calles, azar), recorrido(calles, m.calles, azar)] as [Calle[], Calle[]];
    const de = rs.map((r) => [...new Set(r.flat())]), comunes = de[0].filter((x) => de[1].includes(x)), propios = de.map((d, v) => barajar(d.filter((x) => !de[1 - v].includes(x)), azar));
    if (!comunes.length || comunes.length > 3 || propios.some((p) => p.length < 2)) return null;
    const turnos = m.turnos[0] + Math.floor(azar() * (m.turnos[1] - m.turnos[0] + 1));
    const base: NivelColectivo = {
        turnos, lugares, recorridos: rs, cierres: [], inicios: [propios[0][0], propios[1][0]], paraderos: barajar(comunes, azar).slice(0, 2),
        pasajeros: [{ destino: propios[1][1], plazo: turnos }, { destino: propios[0][1], plazo: turnos }],
    };
    const abierto = explorar(base);
    if (!abierto.mejor) return null;
    // Los cierres caen sobre la mejor partida sin cierres: obligan a buscar otra.
    for (const plan of barajar(planes(abierto.mejor)!, azar)) for (let t = 1; t < plan.length && base.cierres.length < m.cierres; t++) if (plan[t] !== plan[t - 1] && azar() < 0.5) base.cierres.push({ a: plan[t - 1], b: plan[t], turno: t });
    if (base.cierres.length < Math.min(1, m.cierres)) return null;
    // Se juega con el tiempo justo: el plazo es el turno en que termina la mejor partida.
    const r = explorar(base);
    if (!r.mejor || r.turno < m.turnos[0]) return null;
    const nivel = { ...base, turnos: r.turno, pasajeros: base.pasajeros.map((p) => ({ ...p, plazo: r.turno })) as [Pasajero, Pasajero], cierres: base.cierres.filter((c) => c.turno <= r.turno) };
    const fin = explorar(nivel), p = planes(fin.mejor);
    if (!p || fin.total > m.soluciones) return null;
    const espera = p.some((plan) => plan.some((x, i) => i > 0 && x === plan[i - 1]));
    return espera || nivel.cierres.length ? nivel : null;
}
export function nuevoNivel(modo: ModoColectivo, semilla: number): NivelGuardable {
    const azar = azarCon(semilla);
    for (;;) { const n = generar(modo, azar); if (n) return { ...n, semilla }; }
}
export const semillaDelDia = (fecha: string) => semillaDe(`colectivo:${fecha}`);
export const delDia = (fecha: string) => nuevoNivel(MODO_DEL_DIA, semillaDelDia(fecha));
