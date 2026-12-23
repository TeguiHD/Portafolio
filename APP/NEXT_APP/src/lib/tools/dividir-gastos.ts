/**
 * Dividir gastos entre varias personas: cuánto le toca a cada una y con cuántas transferencias, las menos posibles, quedan
 * todos a mano. Todo en pesos enteros: lo que se reparte suma exactamente lo que se gastó.
 */
export interface Persona { id: string; nombre: string; /** Por cuántos cuenta (una pareja, una familia). */ partes: number }
export interface Gasto { id: string; que: string; monto: number; pago: string; /** Entre quiénes se divide. */ entre: string[] }
export interface Cuenta { personas: Persona[]; gastos: Gasto[] }
export interface Pago { de: string; a: string; monto: number }
export interface Balance { id: string; pago: number; consumo: number; saldo: number }

export const LIMITES = { personas: 30, gastos: 100, texto: 40, monto: 1_000_000_000, partes: 9 } as const;
/** Hasta aquí se prueban todos los grupos posibles (2^14 combinaciones: menos de 10 ms); con más, se va de mayor a menor. */
const EXACTO = 14;

/** Reparte un monto entero según las partes. Los pesos que sobran van de a uno, partiendo por una persona distinta en cada gasto. */
export function repartir(monto: number, partes: number[], desde = 0): number[] {
    const suma = partes.reduce((s, p) => s + p, 0); if (!suma) return partes.map(() => 0);
    const base = partes.map((p) => Math.floor((monto * p) / suma)); let sobra = monto - base.reduce((s, b) => s + b, 0);
    for (let i = 0; sobra > 0; i++) { const k = (desde + i) % partes.length; if (partes[k]) { base[k]!++; sobra--; } }
    return base;
}

export function balances({ personas, gastos }: Cuenta): Balance[] {
    const de = new Map(personas.map((p) => [p.id, { id: p.id, pago: 0, consumo: 0, saldo: 0 }]));
    gastos.forEach((g, n) => {
        const quienes = personas.filter((p) => g.entre.includes(p.id)), paga = de.get(g.pago); if (!quienes.length || !paga || g.monto <= 0) return;
        paga.pago += g.monto;
        repartir(g.monto, quienes.map((p) => p.partes), n).forEach((parte, i) => { de.get(quienes[i]!.id)!.consumo += parte; });
    });
    return [...de.values()].map((b) => ({ ...b, saldo: b.pago - b.consumo }));
}

/** Dentro de un grupo que suma cero: quien más debe le paga a quien más le deben. Nunca pasa de (personas − 1) pagos. */
function saldar(grupo: { id: string; saldo: number }[]): Pago[] {
    const debe = grupo.filter((x) => x.saldo < 0).map((x) => ({ id: x.id, n: -x.saldo })), recibe = grupo.filter((x) => x.saldo > 0).map((x) => ({ id: x.id, n: x.saldo })), pagos: Pago[] = [];
    while (debe.length && recibe.length) {
        debe.sort((a, b) => b.n - a.n); recibe.sort((a, b) => b.n - a.n);
        const d = debe[0]!, r = recibe[0]!, monto = Math.min(d.n, r.n);
        pagos.push({ de: d.id, a: r.id, monto }); d.n -= monto; r.n -= monto;
        if (!d.n) debe.shift(); if (!r.n) recibe.shift();
    }
    return pagos;
}

/**
 * Las menos transferencias posibles. Un grupo de k personas que se debe entre sí queda a mano con k − 1 pagos, así que
 * conviene separar a la gente en la mayor cantidad de grupos cuyos saldos sumen cero: se busca probando subconjuntos.
 */
export function transferencias(todos: { id: string; saldo: number }[]): Pago[] {
    const x = todos.filter((b) => b.saldo !== 0), n = x.length; if (!n) return [];
    if (n > EXACTO) return saldar(x);
    const total = 1 << n, suma = new Float64Array(total), grupos = new Uint8Array(total), quita = new Uint8Array(total);
    for (let m = 1; m < total; m++) {
        const bajo = 31 - Math.clz32(m & -m); suma[m] = suma[m & (m - 1)]! + x[bajo]!.saldo;
        let mejor = 0, quien = bajo;
        for (let i = 0; i < n; i++) if (m & (1 << i)) { const g = grupos[m ^ (1 << i)]!; if (g > mejor) { mejor = g; quien = i; } }
        grupos[m] = mejor + (suma[m] === 0 ? 1 : 0); quita[m] = quien;
    }
    // Se desarma desde el total: cada vez que lo que queda suma cero, se cierra un grupo.
    const pagos: Pago[] = []; let grupo: typeof x = [];
    for (let m = total - 1; m; m ^= 1 << quita[m]!) { if (suma[m] === 0 && grupo.length) { pagos.push(...saldar(grupo)); grupo = []; } grupo.push(x[quita[m]!]!); }
    return [...pagos, ...saldar(grupo)].sort((a, b) => b.monto - a.monto);
}

const aTexto = (b: Uint8Array) => btoa(Array.from(b, (c) => String.fromCharCode(c)).join("")).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

/** La cuenta en un texto corto para el enlace. Va después del «#»: el navegador no la manda a ningún servidor. */
export function aEnlace({ personas, gastos }: Cuenta): string {
    const n = new Map(personas.map((p, i) => [p.id, i]));
    return aTexto(new TextEncoder().encode(JSON.stringify([1, personas.map((p) => (p.partes === 1 ? p.nombre : [p.nombre, p.partes])),
        gastos.map((g) => [g.que, g.monto, n.get(g.pago) ?? 0, g.entre.length === personas.length ? 0 : g.entre.map((e) => n.get(e) ?? 0)])])));
}

const entero = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const corto = (v: unknown): v is string => typeof v === "string" && v.length <= LIMITES.texto;

/** Lee la cuenta de un enlace. Lo escribió otra persona: todo se revisa y, si algo no calza, no se abre. */
export function deEnlace(texto: string): Cuenta | null {
    if (texto.length > 20_000) return null;
    try {
        const crudo = atob(texto.replaceAll("-", "+").replaceAll("_", "/")), d: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(crudo, (c) => c.charCodeAt(0))));
        if (!Array.isArray(d) || d[0] !== 1 || !Array.isArray(d[1]) || !Array.isArray(d[2]) || d[1].length > LIMITES.personas || d[2].length > LIMITES.gastos) return null;
        const personas: Persona[] = [], gastos: Gasto[] = [];
        for (const [i, p] of d[1].entries()) { const [nombre, partes] = Array.isArray(p) ? p : [p, 1]; if (!corto(nombre) || !entero(partes, 1, LIMITES.partes)) return null; personas.push({ id: `p${i}`, nombre, partes }); }
        for (const [i, g] of d[2].entries()) {
            if (!Array.isArray(g) || !corto(g[0]) || !entero(g[1], 0, LIMITES.monto) || !entero(g[2], 0, personas.length - 1)) return null;
            const entre: unknown[] = g[3] === 0 ? personas.map((_, k) => k) : Array.isArray(g[3]) ? g[3] : []; if (!entre.every((k) => entero(k, 0, personas.length - 1))) return null;
            gastos.push({ id: `g${i}`, que: g[0], monto: g[1], pago: `p${g[2]}`, entre: [...new Set(entre)].map((k) => `p${k}`) });
        }
        return { personas, gastos };
    } catch { return null; }
}
