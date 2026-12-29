/**
 * Qué nombres caben en el mapa y dónde. Puro: recibe lo que hay a la vista y cuánto mide cada texto, y devuelve los puestos.
 *
 * Reglas: ningún nombre toca a otro, ninguno queda de cabeza, el más importante elige primero. Una calle prueba varios sitios a lo largo antes de
 * rendirse; si no cabe entera, se abrevia; si dobla, las letras la siguen. Los que ya estaban puestos se quedan donde estaban: al arrastrar, los
 * nombres no saltan.
 */
export interface Estilo { /** Alto de la letra en píxeles. */ alto: number; /** Espacio libre alrededor. */ aire: number; /** Cada cuántos píxeles se repite: a lo largo de una línea, o en otro punto que se llama igual. */ separa: number }
export interface Pedido {
    /** Del más completo al más corto. */
    textos: readonly string[];
    e: string;
    /** El mayor elige primero. */
    peso: number;
    /** Un punto en píxeles… */
    x: number; y: number;
    /** …o una línea x, y, x, y… en sus propias unidades: en píxeles es `x + u · s`. */
    linea?: ArrayLike<number>; s?: number; largo?: number;
    /** Sobre la línea, pero siempre derecho: los números de ruta. */
    derecho?: boolean;
    /** Si el lugar está tomado, puede subir o bajar de a tantos píxeles. */
    corre?: number;
    /** Lo que lleva además del texto: un ícono de este ancho, que va aunque el nombre no quepa. */
    icono?: { k: number; lado: number };
}
export interface Letra { t: string; x: number; y: number; giro: number }
export interface Puesto {
    t: string; e: string;
    /** El centro. */
    x: number; y: number; giro: number; ancho: number;
    letras?: readonly Letra[];
    /** Es el ícono, no el nombre. */
    icono?: number;
    /** Cuánto se corrió del punto que nombra: al acercar el mapa se separan los puntos, no el nombre de su punto. */
    dx?: number; dy?: number;
}
/** Izquierda, arriba, derecha, abajo. */
export type Marco = readonly [x0: number, y0: number, x1: number, y1: number];
export interface Medidas {
    /** Ancho del texto. */
    ancho(t: string, e: string): number;
    /** Dónde empieza cada letra, y al final el ancho total. */
    letras(t: string, e: string): { t: string; x: number }[];
}

/* Choques: cajas giradas en una cuadrícula */

/** Centro, mitad del ancho y del alto, giro, y cuánto ocupa a lo ancho y a lo alto ya girada. */
interface Caja { x: number; y: number; a: number; b: number; c: number; s: number; ex: number; ey: number }
export function caja(x: number, y: number, ancho: number, alto: number, giro = 0): Caja {
    const a = ancho / 2, b = alto / 2, c = Math.cos(giro), s = Math.sin(giro);
    return { x, y, a, b, c, s, ex: a * Math.abs(c) + b * Math.abs(s), ey: a * Math.abs(s) + b * Math.abs(c) };
}
/** ¿Los separa alguno de los dos ejes de `p`? */
function aparte(p: Caja, q: Caja, dx: number, dy: number): boolean {
    const c = Math.abs(p.c * q.c + p.s * q.s), s = Math.abs(p.c * q.s - p.s * q.c);
    return Math.abs(dx * p.c + dy * p.s) >= p.a + q.a * c + q.b * s || Math.abs(dy * p.c - dx * p.s) >= p.b + q.a * s + q.b * c;
}
/** Dos rectángulos se tocan si ninguno de sus cuatro ejes los separa. */
export function chocan(p: Caja, q: Caja): boolean {
    const dx = q.x - p.x, dy = q.y - p.y;
    return Math.abs(dx) < p.ex + q.ex && Math.abs(dy) < p.ey + q.ey && !aparte(p, q, dx, dy) && !aparte(q, p, dx, dy);
}
const CELDA = 72, FILA = 4096;
class Ocupado {
    private readonly celdas = new Map<number, Caja[]>();
    cabe(l: readonly Caja[]): boolean {
        for (const k of l) {
            const i1 = Math.floor((k.x + k.ex) / CELDA), j1 = Math.floor((k.y + k.ey) / CELDA);
            for (let j = Math.floor((k.y - k.ey) / CELDA); j <= j1; j++) for (let i = Math.floor((k.x - k.ex) / CELDA); i <= i1; i++) { const v = this.celdas.get(j * FILA + i); if (v) for (const q of v) if (chocan(k, q)) return false; }
        }
        return true;
    }
    pon(l: readonly Caja[]): void {
        for (const k of l) {
            const i1 = Math.floor((k.x + k.ex) / CELDA), j1 = Math.floor((k.y + k.ey) / CELDA);
            for (let j = Math.floor((k.y - k.ey) / CELDA); j <= j1; j++) for (let i = Math.floor((k.x - k.ex) / CELDA); i <= i1; i++) { const v = this.celdas.get(j * FILA + i); if (v) v.push(k); else this.celdas.set(j * FILA + i, [k]); }
        }
    }
}
const cajasDe = (p: Puesto, { alto, aire }: Estilo): Caja[] => (p.letras ? p.letras.map((l) => caja(l.x, l.y, alto * 0.62 + 2 * aire, alto + 2 * aire, l.giro)) : [caja(p.x, p.y, p.ancho + 2 * aire, (p.icono === undefined ? alto : p.ancho) + 2 * aire, p.giro)]);

/* Caminar por una línea */

/** Una línea en píxeles con su largo acumulado. Se reutiliza: hay cientos por pantalla. */
class Camino {
    p = new Float64Array(512); d = new Float64Array(256); n = 0;
    private x0 = 0; private y0 = 0; private x1 = 0; private y1 = 0;
    pone(l: ArrayLike<number>, x: number, y: number, s: number): void {
        if (l.length > this.p.length) { this.p = new Float64Array(l.length * 2); this.d = new Float64Array(l.length); }
        const { p, d } = this;
        let ax = x + l[0]! * s, ay = y + l[1]! * s, largo = 0, x0 = ax, x1 = ax, y0 = ay, y1 = ay;
        p[0] = ax; p[1] = ay; d[0] = 0;
        for (let i = 2; i < l.length; i += 2) {
            const bx = x + l[i]! * s, by = y + l[i + 1]! * s;
            largo += Math.hypot(bx - ax, by - ay);
            p[i] = ax = bx; p[i + 1] = ay = by; d[i >> 1] = largo;
            if (bx < x0) x0 = bx; else if (bx > x1) x1 = bx;
            if (by < y0) y0 = by; else if (by > y1) y1 = by;
        }
        this.n = l.length >> 1; this.x0 = x0; this.y0 = y0; this.x1 = x1; this.y1 = y1;
    }
    get largo(): number { return this.d[this.n - 1]!; }
    /** En qué tramo cae una distancia. */
    tramo(d: number): number { let a = 0, b = this.n - 2; while (a < b) { const m = (a + b + 1) >> 1; if (this.d[m]! <= d) a = m; else b = m - 1; } return a; }
    en(d: number, i = this.tramo(d)): [number, number] {
        const l = this.d[i + 1]! - this.d[i]!, t = l ? (d - this.d[i]!) / l : 0, k = 2 * i;
        return [this.p[k]! + (this.p[k + 2]! - this.p[k]!) * t, this.p[k + 1]! + (this.p[k + 3]! - this.p[k + 1]!) * t];
    }
    /** A qué distancia del comienzo pasa más cerca de un punto. Null si no pasa a menos de `max`. */
    junto(x: number, y: number, max: number): number | null {
        let mejor: number | null = null, d2 = max * max;
        for (let i = 0; i + 1 < this.n; i++) {
            const k = 2 * i, ax = this.p[k]!, ay = this.p[k + 1]!, dx = this.p[k + 2]! - ax, dy = this.p[k + 3]! - ay, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0, e = (ax + dx * t - x) ** 2 + (ay + dy * t - y) ** 2;
            if (e < d2) { d2 = e; mejor = this.d[i]! + (this.d[i + 1]! - this.d[i]!) * t; }
        }
        return mejor;
    }
    /** Las partes que quedan dentro de un marco, como distancias desde el principio. */
    adentro([x0, y0, x1, y1]: Marco): [number, number][] {
        if (this.x0 >= x0 && this.y0 >= y0 && this.x1 <= x1 && this.y1 <= y1) return [[0, this.largo]];
        const r: [number, number][] = [], { p, d } = this;
        for (let i = 0; i + 1 < this.n; i++) {
            const k = 2 * i, x = p[k]!, y = p[k + 1]!, dx = p[k + 2]! - x, dy = p[k + 3]! - y;
            let a = 0, b = 1;
            // Entre qué partes del tramo se cumple cada borde.
            if (dx) { const u = (x0 - x) / dx, v = (x1 - x) / dx; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } else if (x < x0 || x > x1) continue;
            if (dy) { const u = (y0 - y) / dy, v = (y1 - y) / dy; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } else if (y < y0 || y > y1) continue;
            if (a > b) continue;
            const l = d[i + 1]! - d[i]!, desde = d[i]! + a * l, hasta = d[i]! + b * l, u = r.at(-1);
            if (u && desde - u[1] < 0.5) u[1] = hasta; else r.push([desde, hasta]);
        }
        return r;
    }
}

const RECTO = Math.PI / 2, VUELTA = Math.PI * 2;
/** El mismo ángulo entre −180° y 180°. */
const giroCorto = (g: number) => g - VUELTA * Math.round(g / VUELTA);
/** Se lee de izquierda a derecha; una calle vertical, de abajo hacia arriba. */
const alDerecho = (g: number) => { const r = giroCorto(g); return r >= RECTO - 1e-6 ? r - Math.PI : r < -RECTO - 1e-6 ? r + Math.PI : r; };

/** El texto con el centro a `centro` píxeles del comienzo de la línea. Null si ahí la línea dobla demasiado. */
function sobre(c: Camino, centro: number, ancho: number, alto: number, letras: (() => { t: string; x: number }[]) | null): Pick<Puesto, "x" | "y" | "giro" | "letras"> | null {
    const a = centro - ancho / 2, b = centro + ancho / 2, i = c.tramo(a), j = c.tramo(b), [ax, ay] = c.en(a, i), [bx, by] = c.en(b, j), dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy);
    if (l < ancho * 0.7) return null;
    let min = 0, max = 0;
    for (let k = i + 1; k <= j; k++) { const q = ((c.p[2 * k + 1]! - ay) * dx - (c.p[2 * k]! - ax) * dy) / l; min = Math.min(min, q); max = Math.max(max, q); }
    // Un desvío menor que un tercio de la letra no se nota: se escribe derecho, que se lee mejor.
    if (max - min <= alto * 0.36) { const m = (max + min) / 2; return { x: (ax + bx) / 2 - (dy / l) * m, y: (ay + by) / 2 + (dx / l) * m, giro: alDerecho(Math.atan2(dy, dx)) }; }
    if (!letras) return null;
    const deIda = dx > 1e-6 || (Math.abs(dx) <= 1e-6 && dy < 0), l2 = letras(), r: Letra[] = [];
    let antes = 0, primera = 0;
    for (let k = 0; k + 1 < l2.length; k++) {
        const o = (l2[k]!.x + l2[k + 1]!.x) / 2, d = deIda ? a + o : b - o, [x, y] = c.en(d), [px, py] = c.en(Math.max(0, d - alto * 0.45)), [qx, qy] = c.en(Math.min(c.largo, d + alto * 0.45));
        const g = giroCorto(Math.atan2(qy - py, qx - px) + (deIda ? 0 : Math.PI));
        // Ni una letra pasada de la vertical, ni un quiebre entre dos, ni una curva cerrada.
        if (Math.abs(g) > RECTO || (k && (Math.abs(giroCorto(g - antes)) > 0.34 || Math.abs(giroCorto(g - primera)) > 1.25))) return null;
        if (!k) primera = g;
        antes = g;
        r.push({ t: l2[k]!.t, x, y, giro: g });
    }
    const m = r[r.length >> 1]!;
    return { x: m.x, y: m.y, giro: m.giro, letras: r };
}

/** Solo estas escrituras se pueden separar letra por letra: en las demás la forma depende de la vecina. */
const SUELTAS = /^[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{N}\p{P}\p{Zs}]+$/u;

export interface Encargo {
    pedidos: readonly Pedido[];
    medidas: Medidas;
    estilos: Readonly<Record<string, Estilo>>;
    /** Dónde se puede escribir, y qué parte se está viendo: ahí cada calle lleva al menos un nombre, si cabe. */
    area: Marco; vista: Marco;
    /** Lo que ningún nombre debe tapar. */
    tapado?: readonly Marco[];
    /** Los que ya estaban, en el lugar que les toca ahora. */
    previos?: readonly Puesto[];
    /** El mapa solo se corrió: los de antes valen tal cual. Si se acercó, son nada más que el primer lugar donde probar. */
    firmes?: boolean;
}
interface Grupo { p: Pedido[]; clave: string; peso: number; largo: number; puestos: Puesto[]; antes: Puesto[] }
const GRUPOS_POR_PASO = 12;
/** Corre un trabajo por partes hasta el final. */
export function termina<T>(g: Generator<void, T>): T { for (;;) { const r = g.next(); if (r.done) return r.value; } }
export const coloca = (e: Encargo): Puesto[] => termina(colocando(e));

/** Ubica los nombres por partes: cede el paso cada tanto para que el mapa no se trabe en un teléfono lento. */
export function* colocando({ pedidos, medidas: m, estilos, area, vista, tapado = [], previos = [], firmes = true }: Encargo): Generator<void, Puesto[]> {
    const ocupado = new Ocupado(), puestos: Puesto[] = [], camino = new Camino(), grupos = new Map<string, Grupo>();
    ocupado.pon(tapado.map(([x0, y0, x1, y1]) => caja((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0)));
    // Una calle llega en varios trozos, uno por tesela: se tratan juntos.
    for (const p of pedidos) {
        const clave = `${p.e}${p.icono?.k ?? ""}\u0001${p.textos[0]}`, g = grupos.get(clave), l = (p.largo ?? 0) * (p.s ?? 1);
        if (g) { g.p.push(p); if (p.peso > g.peso) g.peso = p.peso; g.largo += l; } else grupos.set(clave, { p: [p], clave, peso: p.peso, largo: l, puestos: [], antes: [] });
    }
    const orden = [...grupos.values()].sort((a, b) => b.peso - a.peso || b.largo - a.largo || (a.clave < b.clave ? -1 : 1));
    // Los íconos van después de las ciudades y antes que todo lo demás. Su nombre no se busca entre los de antes: va con su ícono o no va.
    const conIcono = orden.filter((g) => g.p[0]!.icono), corte = conIcono.length ? orden.indexOf(conIcono[0]!) : orden.length, resto = orden.slice(corte).filter((g) => !g.p[0]!.icono);
    yield;
    const intenta = (g: Grupo, p: Puesto, marco: Marco): boolean => {
        const l = cajasDe(p, estilos[p.e]!);
        for (const k of l) if (k.x - k.ex < marco[0] || k.y - k.ey < marco[1] || k.x + k.ex > marco[2] || k.y + k.ey > marco[3]) return false;
        if (!ocupado.cabe(l)) return false;
        ocupado.pon(l); puestos.push(p); g.puestos.push(p);
        return true;
    };
    // El texto pudo quedar abreviado: se busca entre todos los del grupo.
    const de = new Map<string, Grupo>(), deIcono = new Map<string, Puesto[]>();
    for (const g of orden) for (const t of g.p[0]!.textos) if (g.p[0]!.icono) deIcono.set(`${g.p[0]!.e}\u0001${t}`, []); else de.set(`${g.p[0]!.e}\u0001${t}`, g);
    for (const p of previos) if (p.icono === undefined) { const k = `${p.e}\u0001${p.t}`; (deIcono.get(k) ?? de.get(k)?.antes)?.push(p); }
    /** Los que ya estaban van primero, para que no salten. */
    const vuelven = (l: readonly Grupo[]) => { if (firmes) for (const g of l) if (g.antes.length) g.antes = g.antes.filter((p) => !intenta(g, p, area)); };

    /** Los más cercanos de igual nombre son el mismo lugar: las dos bocas de una estación, o un parque que llega en dos teselas. */
    const repetido = (g: Grupo, p: Pedido) => p.textos[0] !== "" && g.puestos.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < estilos[p.e]!.separa);
    const ponIcono = (g: Grupo, p: Pedido) => !repetido(g, p) && intenta(g, { t: p.textos[0]!, e: p.e, x: p.x, y: p.y, giro: 0, ancho: p.icono!.lado, icono: p.icono!.k }, area);
    /** El nombre de un ícono va al lado que tenga lugar; si ya tenía uno, primero ese. */
    const ponSuNombre = (g: Grupo, p: Pedido) => {
        const { alto, aire } = estilos[p.e]!, { lado } = p.icono!;
        for (const t of p.textos) if (t) {
            const a = m.ancho(t, p.e), dx = lado / 2 + a / 2 + aire * 2, dy = lado / 2 + alto / 2 + aire, antes = deIcono.get(`${p.e}\u0001${t}`)?.find((q) => Math.hypot(q.x - (q.dx ?? 0) - p.x, q.y - (q.dy ?? 0) - p.y) < 2);
            for (const [x, y] of [...(antes ? [[antes.dx ?? 0, antes.dy ?? 0] as const] : []), [dx, 0], [-dx, 0], [0, dy], [0, -dy]] as const) if (intenta(g, { t, e: p.e, x: p.x + x, y: p.y + y, giro: 0, ancho: a, dx: x, dy: y }, area)) return;
        }
    };
    const ponPunto = (g: Grupo, p: Pedido) => {
        if (repetido(g, p)) return;
        // El nombre de un país puede correrse un poco: así no se pierde por la capital.
        for (const t of p.textos) { const ancho = m.ancho(t, p.e); for (const k of p.corre ? [0, 1, -1, 2, -2] : [0]) if (intenta(g, { t, e: p.e, x: p.x, y: p.y + k * (p.corre ?? 0), giro: 0, ancho, dx: 0, dy: k * (p.corre ?? 0) }, area)) return; }
    };
    /** Busca sitio a lo largo de la línea, dentro del marco. Con `todos`, uno cada `separa` píxeles; si no, uno y basta. */
    const ponLinea = (g: Grupo, p: Pedido, marco: Marco, todos: boolean): boolean => {
        const { alto, aire, separa } = estilos[p.e]!, l = p.linea!, s = p.s!, largo = (p.largo ?? Infinity) * s;
        if (largo < (p.derecho ? alto * 2 : m.ancho(p.textos.at(-1)!, p.e))) return false;
        camino.pone(l, p.x, p.y, s);
        const partes = camino.adentro(marco), lejos = separa * 0.75;
        const prueba = (c: number, t: string, ancho: number, letras: (() => { t: string; x: number }[]) | null): boolean => { const q = p.derecho ? (([x, y]) => ({ x, y, giro: 0 }))(camino.en(c)) : sobre(camino, c, ancho, alto, letras); return q !== null && intenta(g, { t, e: p.e, ancho, ...q }, marco); };
        let puso = false;
        for (const t of p.textos) {
            const ancho = m.ancho(t, p.e), hueco = p.derecho ? alto : ancho + aire * 2;
            if (largo < hueco) continue;
            const letras = !p.derecho && SUELTAS.test(t) ? () => m.letras(t, p.e) : null;
            for (const [a, b] of partes) {
                if (b - a < hueco) continue;
                // Donde estaba antes, si todavía cabe.
                for (const q of g.antes) { const c = camino.junto(q.x, q.y, 8); if (c !== null && c - hueco / 2 >= a && c + hueco / 2 <= b && !g.puestos.some((r) => Math.hypot(r.x - q.x, r.y - q.y) < lejos) && prueba(c, t, ancho, letras)) { puso = true; if (!todos) return true; } }
                const cuantos = todos ? Math.max(1, Math.round((b - a) / separa)) : 1, cada = (b - a) / cuantos, paso = Math.max(12, hueco / 4), medio = cuantos > 1 ? cada / 2 : (b - a - hueco) / 2;
                for (let i = 0; i < cuantos; i++) {
                    const c0 = a + (i + 0.5) * cada;
                    // Del centro hacia los lados.
                    busca: for (let k = 0; k * paso <= medio; k++) for (let lado = 1; lado >= (k ? -1 : 1); lado -= 2) {
                        const c = c0 + lado * k * paso;
                        if (c - hueco / 2 < a || c + hueco / 2 > b) continue;
                        if (g.puestos.length) { const [x, y] = camino.en(c); if (g.puestos.some((q) => Math.hypot(q.x - x, q.y - y) < lejos)) { if (todos) break busca; continue; } }
                        if (prueba(c, t, ancho, letras)) { puso = true; if (!todos) return true; break busca; }
                    }
                }
            }
            if (puso) return true;
        }
        return puso;
    };

    let n = 0;
    const unaVez = (g: Grupo) => {
        if (!g.p[0]!.linea) { for (const p of g.p) ponPunto(g, p); return; }
        // A la vista tiene que quedar al menos uno: se prueba trozo por trozo, del más largo al más corto.
        if (g.puestos.some((q) => q.x >= vista[0] && q.y >= vista[1] && q.x <= vista[2] && q.y <= vista[3])) return;
        if (g.p.length > 1) g.p.sort((a, b) => (b.largo ?? 0) * (b.s ?? 1) - (a.largo ?? 0) * (a.s ?? 1));
        for (const p of g.p) if (ponLinea(g, p, vista, false)) break;
    };
    const primeros = orden.slice(0, corte);
    vuelven(primeros);
    for (const g of primeros) { unaVez(g); if (++n % GRUPOS_POR_PASO === 0) yield; }
    // Todos los íconos antes que cualquiera de sus nombres: el de un hospital no le quita el lugar a la bomba de al lado.
    const llevan = conIcono.flatMap((g) => g.p.filter((p) => ponIcono(g, p)).map((p) => [g, p] as const));
    yield;
    for (const [g, p] of llevan) { ponSuNombre(g, p); if (++n % GRUPOS_POR_PASO === 0) yield; }
    vuelven(resto);
    yield;
    for (const g of resto) { unaVez(g); if (++n % GRUPOS_POR_PASO === 0) yield; }
    // Lo que se repite, y lo que va a aparecer al arrastrar, usa el lugar que sobró.
    for (const g of orden) {
        if (!g.p[0]!.linea) continue;
        if (++n % GRUPOS_POR_PASO === 0) yield;
        const lejos = estilos[g.p[0]!.e]!.separa * 0.75;
        for (const p of g.p) {
            // Si el trozo entero queda cerca de uno ya puesto, no hay para qué recorrerlo.
            const s = p.s!, x = p.x + p.linea![0]! * s, y = p.y + p.linea![1]! * s, l = (p.largo ?? Infinity) * s;
            if (!g.puestos.some((q) => Math.hypot(q.x - x, q.y - y) + l < lejos)) ponLinea(g, p, area, true);
        }
    }
    return puestos;
}

/* Abreviar */

const SIEMPRE: readonly [RegExp, string][] = [[/^(Avenida|Avda\.?|Avd\.?)\s/iu, "Av. "], [/^(Pasaje|Psje\.?|Pje)\s/iu, "Pje. "]];
const SI_NO_CABE: readonly [RegExp, string][] = [
    ["General", "Gral."], ["Presidente", "Pdte."], ["Almirante", "Alm."], ["Capitán", "Cap."], ["Teniente", "Tte."], ["Coronel", "Cnel."], ["Comandante", "Cdte."], ["Doctora", "Dra."], ["Doctor", "Dr."], ["Profesora?", "Prof."],
    ["Ingeniero", "Ing."], ["Arquitecto", "Arq."], ["Santa", "Sta."], ["Santo", "Sto."], ["Nuestra Señora", "N. Sra."], ["Libertador", "Lib."], ["Camino", "Cno."], ["Autopista", "Autop."], ["Boulevard|Bulevar", "Blvd."], ["Monseñor", "Mons."],
    ["Poniente", "Pte."], ["Oriente", "Ote."], ["Street", "St."], ["Avenue", "Ave."], ["Road", "Rd."], ["Drive", "Dr."], ["Straße", "Str."],
].map(([a, b]) => [new RegExp(`(?<![\\p{L}])(?:${a})(?![\\p{L}])`, "gu"), b!]);
/** Como se escribe en un letrero: «Av. Libertad», «Pje. Los Aromos». */
export const deLetrero = (n: string): string => SIEMPRE.reduce((s, [r, a]) => s.replace(r, a), n);
const yaFormadas = new Map<string, readonly string[]>();
/** Las formas en que se puede escribir una calle, de la más completa a la más corta. Las mismas mil calles se piden una y otra vez: se guardan. */
export function formas(n: string): readonly string[] {
    let f = yaFormadas.get(n);
    if (f) return f;
    const a = deLetrero(n), b = SI_NO_CABE.reduce((s, [r, c]) => s.replace(r, c), a);
    f = a === b ? [a] : [a, b];
    if (yaFormadas.size > 5000) yaFormadas.clear();
    yaFormadas.set(n, f);
    return f;
}
