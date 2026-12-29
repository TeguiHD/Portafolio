/** Distancias, rumbos y comunas. Sin nada del servidor: la ficha de un punto se arma en el teléfono, sin contarle a nadie dónde se tocó. */
const RAD = Math.PI / 180, R_KM = 6371;

/** Kilómetros entre dos puntos por el círculo máximo. */
export function km(la1: number, lo1: number, la2: number, lo2: number): number {
    const a = Math.sin((la2 - la1) * RAD / 2) ** 2 + Math.cos(la1 * RAD) * Math.cos(la2 * RAD) * Math.sin((lo2 - lo1) * RAD / 2) ** 2;
    return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}
/** Hacia dónde apunta un vector (este, norte), en grados desde el norte y en el sentido del reloj. */
export const rumbo = (este: number, norte: number): number => (Math.atan2(este, norte) / RAD + 360) % 360;

export function masCercano<T extends { la: number; lo: number }>(la: number, lo: number, lista: readonly T[]): { x: T; km: number } | null {
    let x: T | null = null, m = Infinity;
    for (const y of lista) { const d = km(la, lo, y.la, y.lo); if (d < m) { m = d; x = y; } }
    return x && { x, km: m };
}

/** El archivo datos/comunas.json: bordes como arcos compartidos (pasos enteros de 1/escala de grado) y, por comuna, qué arcos la forman. */
export interface ArchivoComunas { escala: number; arcos: number[][]; comunas: { c: number; n: string; a: number[][] }[] }
export interface Comuna { c: number; n: string }

/** La comuna 346 no viene en el archivo de la Biblioteca del Congreso. El territorio que Chile reclama va de 53° a 90° O y no fija límite norte: aquí, 60° S. */
const ANTARTICA = { c: 12202, n: "Antártica" }, enAntartica = (la: number, lo: number) => la <= -60 && lo >= -90 && lo <= -53;

export class Comunas {
    readonly lista: readonly Comuna[];
    private cajas: { c: Comuna; a: Int32Array; o: number; e: number; s: number; n: number }[];
    private arcos: Float64Array[];
    private unaVez: Float64Array[];
    private costa: readonly Float64Array[] | null = null;
    constructor(f: ArchivoComunas) {
        // La caja de cada arco sale al abrirlo: casi todos son el borde de dos comunas, y recorrerlos de nuevo por cada una se notaba en un teléfono.
        const cajas = new Float64Array(f.arcos.length * 4);
        this.arcos = f.arcos.map((p, j) => {
            const v = new Float64Array(p.length); let x = 0, y = 0, o = Infinity, e = -Infinity, s = Infinity, n = -Infinity;
            for (let i = 0; i < p.length; i += 2) { x += p[i]!; y += p[i + 1]!; v[i] = x / f.escala; v[i + 1] = y / f.escala; if (x < o) o = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
            cajas[j * 4] = o / f.escala; cajas[j * 4 + 1] = e / f.escala; cajas[j * 4 + 2] = s / f.escala; cajas[j * 4 + 3] = n / f.escala;
            return v;
        });
        const usos = new Uint8Array(this.arcos.length);
        this.cajas = f.comunas.map(({ c, n, a }) => {
            const suyos = Int32Array.from(a.flat(), (i) => (i < 0 ? ~i : i)); let o = Infinity, e = -Infinity, s = Infinity, no = -Infinity;
            for (const i of suyos) { usos[i]!++; o = Math.min(o, cajas[i * 4]!); e = Math.max(e, cajas[i * 4 + 1]!); s = Math.min(s, cajas[i * 4 + 2]!); no = Math.max(no, cajas[i * 4 + 3]!); }
            return { c: { c, n }, a: suyos, o, e, s, n: no };
        });
        this.lista = [...this.cajas.map((x) => x.c), ANTARTICA];
        this.unaVez = this.arcos.filter((_, i) => usos[i] === 1);
    }
    /** La comuna del punto; si cae fuera por menos de `margenKm` (una bahía, el borde simplificado), la más cercana. */
    de(la: number, lo: number, margenKm = 0): Comuna | null {
        if (enAntartica(la, lo)) return ANTARTICA;
        for (const x of this.cajas) if (la >= x.s && la <= x.n && lo >= x.o && lo <= x.e && this.dentro(x.a, la, lo)) return x.c;
        if (!margenKm) return null;
        let mejor: Comuna | null = null, m = margenKm; const dy = margenKm / 111, dx = dy / Math.max(.2, Math.cos(la * RAD));
        for (const x of this.cajas) if (la >= x.s - dy && la <= x.n + dy && lo >= x.o - dx && lo <= x.e + dx) { const d = this.alBorde(x.a, la, lo); if (d <= m) { m = d; mejor = x.c; } }
        return mejor;
    }
    /** Todas las que tienen el punto dentro o a menos de `margenKm`. Un sismo en la frontera es noticia a los dos lados. */
    todas(la: number, lo: number, margenKm: number): Comuna[] {
        const dy = margenKm / 111, dx = dy / Math.max(.2, Math.cos(la * RAD));
        return this.cajas.filter((x) => la >= x.s - dy && la <= x.n + dy && lo >= x.o - dx && lo <= x.e + dx && (this.dentro(x.a, la, lo) || this.alBorde(x.a, la, lo) <= margenKm)).map((x) => x.c);
    }
    /** Los bordes que no comparten dos comunas: la costa, la frontera y las islas. Listas de longitud y latitud alternadas. */
    contorno(): readonly Float64Array[] {
        // En unos pocos límites la fuente trae dos líneas casi iguales, una por comuna: si a ambos lados hay comuna, no es borde.
        return (this.costa ??= this.unaVez.filter((v) => {
            let largo = 0, interior = 0;
            for (let k = 2; k < v.length; k += 2) {
                const dx = v[k]! - v[k - 2]!, dy = v[k + 1]! - v[k - 1]!, l = Math.hypot(dx, dy), x = (v[k]! + v[k - 2]!) / 2, y = (v[k + 1]! + v[k - 1]!) / 2, a = .003 * dx / l, b = .003 * dy / l;
                if (l) { largo += l; if (this.de(y + a, x - b) && this.de(y - a, x + b)) interior += l; }
            }
            return interior < largo / 2;
        }));
    }
    /** Todos los arcos y los índices de los de una comuna, para dibujarla. */
    trazos(codigo: number): readonly Float64Array[] { const x = this.cajas.find((y) => y.c.c === codigo); return x ? Array.from(x.a, (i) => this.arcos[i]!) : []; }

    // Cruces de una línea hacia el este. No hace falta armar los anillos: basta con recorrer cada tramo una vez, en cualquier orden.
    private dentro(a: Int32Array, la: number, lo: number): boolean {
        let si = false;
        for (const i of a) { const v = this.arcos[i]!; for (let k = 2; k < v.length; k += 2) { const y1 = v[k - 1]!, y2 = v[k + 1]!; if ((y1 > la) !== (y2 > la) && lo < v[k - 2]! + (la - y1) / (y2 - y1) * (v[k]! - v[k - 2]!)) si = !si; } }
        return si;
    }
    private alBorde(a: Int32Array, la: number, lo: number): number {
        const ex = 111.195 * Math.cos(la * RAD), ey = 111.195; let m = Infinity;
        for (const i of a) {
            const v = this.arcos[i]!;
            for (let k = 2; k < v.length; k += 2) {
                const ax = (v[k - 2]! - lo) * ex, ay = (v[k - 1]! - la) * ey, dx = (v[k]! - v[k - 2]!) * ex, dy = (v[k + 1]! - v[k - 1]!) * ey, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
                m = Math.min(m, (ax + t * dx) ** 2 + (ay + t * dy) ** 2);
            }
        }
        return Math.sqrt(m);
    }
}
