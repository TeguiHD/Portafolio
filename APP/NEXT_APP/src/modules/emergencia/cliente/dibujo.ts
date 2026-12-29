import { abreAnillo, diceDistancia, type Anillo, type Plano, type PuntoOficial } from "@/lib/evacuacion";

/** El plano de la comuna como SVG propio. No se piden teselas: pedirlas le diría al servidor dónde está la persona. */
const L = 360, KM = 111_132;
export interface Vista { la: number; lo: number; /** Metros del centro al borde. */ r: number }
export const abrePlano = (p: Plano) => ({ anillos: p.anillos.map(abreAnillo), vias: p.vias.map(abreAnillo) });
export type Abierto = ReturnType<typeof abrePlano>;

/** Recorta un polígono al cuadro (Sutherland y Hodgman). Mover los puntos de afuera al borde, en cambio, cambiaría la forma de adentro. */
function recorta(p: number[]): number[] {
    for (const [eje, tope, s] of [[0, -9, 1], [0, L + 9, -1], [1, -9, 1], [1, L + 9, -1]] as const) {
        const r: number[] = [];
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
            const a = (p[j + eje]! - tope) * s, b = (p[i + eje]! - tope) * s;
            if (a >= 0 !== b >= 0) { const t = a / (a - b); r.push(p[j]! + (p[i]! - p[j]!) * t, p[j + 1]! + (p[i + 1]! - p[j + 1]!) * t); }
            if (b >= 0) r.push(p[i]!, p[i + 1]!);
        }
        p = r;
    }
    return p;
}
const redondo = (m: number) => { const p = 10 ** Math.floor(Math.log10(m)); return (m / p >= 5 ? 5 : m / p >= 2 ? 2 : 1) * p; };

export function dibuja({ v, planos, puntos, yo, dice }: { v: Vista; planos: readonly Abierto[]; puntos: readonly PuntoOficial[]; yo?: { la: number; lo: number; m: number }; dice: string }): string {
    const e = L / 2 / v.r, kx = KM * Math.cos((v.la * Math.PI) / 180) * e, ky = KM * e, X = (lo: number) => L / 2 + (lo - v.lo) * kx, Y = (la: number) => L / 2 - (la - v.la) * ky, n = (x: number) => x.toFixed(1);
    const pone = (a: Anillo) => { const r: number[] = []; for (let i = 0; i < a.length; i += 2) { const x = X(a[i + 1]!), y = Y(a[i]!), k = r.length; if (!k || i === a.length - 2 || Math.abs(x - r[k - 2]!) + Math.abs(y - r[k - 1]!) > 0.8) r.push(x, y); } return r; };
    const traza = (p: number[]) => { let s = ""; for (let i = 0; i < p.length; i += 2) s += `${i ? "L" : "M"}${n(p[i]!)} ${n(p[i + 1]!)}`; return s; };
    const visible = (p: number[]) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]!); c = Math.max(c, p[i]!); b = Math.min(b, p[i + 1]!); d = Math.max(d, p[i + 1]!); } return c > 0 && a < L && d > 0 && b < L; };
    const area = planos.flatMap((p) => p.anillos).map((a) => recorta(pone(a))).filter((p) => p.length > 4).map((p) => `${traza(p)}Z`).join(""), vias = planos.flatMap((p) => p.vias).map(pone).filter(visible).map(traza).join("");
    const pe = puntos.map(([la, lo]) => [X(lo), Y(la)] as const).filter(([x, y]) => x > 8 && x < L - 8 && y > 8 && y < L - 8), chico = pe.length > 25;
    const marcas = pe.map(([x, y]) => (chico ? `<circle class="pe" cx="${n(x)}" cy="${n(y)}" r="3.5"/>` : `<g><rect class="pe" x="${n(x - 10)}" y="${n(y - 8)}" width="20" height="16" rx="3"/><text x="${n(x)}" y="${n(y + 4)}">PE</text></g>`)).join("");
    const tu = yo ? `<circle class="error" cx="${n(X(yo.lo))}" cy="${n(Y(yo.la))}" r="${n(Math.max(12, yo.m * e))}"/><circle class="yo" cx="${n(X(yo.lo))}" cy="${n(Y(yo.la))}" r="7"/>` : "", regla = redondo(v.r * 0.6), largo = regla * e;
    return `<svg class="plano" viewBox="0 0 ${L} ${L}" role="img" aria-label="${dice.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)}"><path class="area" fill-rule="evenodd" d="${area}"/><path class="via" d="${vias}"/><path class="via az" d="${vias}"/>${marcas}${tu}<path class="regla" d="M14 ${L - 20}v6h${n(largo)}v-6"/><text class="esc" x="14" y="${L - 26}">${diceDistancia(regla)}</text></svg>`;
}

/** El cuadro que muestra a la persona y su punto más cercano, sin alejarse tanto que ya no se entienda. */
export const vistaDe = (la: number, lo: number, error: number, aPunto: number): Vista => ({ la, lo, r: Math.min(4000, Math.max(500, error * 1.4, aPunto * 1.25)) });
export const vistaDeComuna = ([, , s, o, n, e]: readonly [string, string, number, number, number, number, number]): Vista => { const la = (s + n) / 2; return { la, lo: (o + e) / 2, r: Math.max(600, ((n - s) * KM) / 1.85, ((e - o) * KM * Math.cos((la * Math.PI) / 180)) / 1.85) }; };
