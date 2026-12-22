import { copiar, paso, QUIETO, type Cuerpo, type Entrada, type Estado, type Fase, type Suceso } from "./motor";

/**
 * Lo que viaja en un partido por enlace. Quien creó la sala lleva el partido y manda fotos del estado; los demás mandan lo
 * que aprietan. Cada quien ve lo suyo al instante: adelanta el partido con sus propias entradas y, al llegar una foto,
 * vuelve a ese momento y repite lo que aún no estaba contado. Todo lo que llega se valida: viene de otro navegador.
 */
const FASES: Fase[] = ["saque", "juego", "gol", "fin"];
const K = 64;
const q = (v: number) => Math.round(v * K);
const boton = (e: Entrada) => (e.patea ? 1 : 0) + (e.pica ? 2 : 0);
const entradaDe = (x: number, y: number, b: number): Entrada => ({ x: Math.max(-100, Math.min(100, x)), y: Math.max(-100, Math.min(100, y)), patea: !!(b & 1), pica: !!(b & 2) });
const enteros = (t: string, n: number): number[] | null => { try { const a = JSON.parse(t) as unknown; return Array.isArray(a) && a.length === n && a.every((x) => Number.isInteger(x)) ? (a as number[]) : null; } catch { return null; } };

const LARGO_FOTO = 10 + 4 + 4 * 8 + 5 + 4 * 3 + 4;
export interface Foto { estado: Estado; entradas: Entrada[]; acuses: number[] }
/** `acuses[p]`: hasta qué entrada de cada puesto está contada en esta foto. */
export function empacar(e: Estado, entradas: readonly Entrada[], acuses: readonly number[]): string {
    const c = (o: Cuerpo) => [q(o.x), q(o.y), q(o.vx), q(o.vy)], a = e.auto;
    return `F${JSON.stringify([e.t, FASES.indexOf(e.fase), e.espera, e.reloj, e.oro ? 1 : 0, e.goles[0], e.goles[1], e.proximoAuto, e.toco, e.antes, ...c(e.balon),
        ...e.jugadores.flatMap((j) => [...c(j), q(j.mx), q(j.my), j.carga, j.pique]), a ? 1 : 0, a?.desde ?? 0, a?.carril ?? 0, a?.dir ?? 1, a ? q(a.x) : 0,
        ...[0, 1, 2, 3].flatMap((i) => { const n = entradas[i] ?? QUIETO; return [n.x, n.y, boton(n)]; }), ...[0, 1, 2, 3].map((i) => acuses[i] ?? 0)])}`;
}
export function desempacar(t: string): Foto | null {
    if (t[0] !== "F") return null;
    const a = enteros(t.slice(1), LARGO_FOTO);
    if (!a || !FASES[a[1]] || a.some((x) => Math.abs(x) > 1e9)) return null;
    const c = (i: number): Cuerpo => ({ x: a[i] / K, y: a[i + 1] / K, vx: a[i + 2] / K, vy: a[i + 3] / K });
    const u = 14 + 32, n = u + 5;
    return {
        estado: { t: a[0], fase: FASES[a[1]], espera: a[2], reloj: a[3], oro: !!a[4], goles: [a[5], a[6]], proximoAuto: a[7], toco: a[8], antes: a[9], balon: c(10), azar: 1,
            jugadores: [0, 1, 2, 3].map((i) => { const k = 14 + i * 8; return { ...c(k), mx: a[k + 4] / K, my: a[k + 5] / K, carga: a[k + 6], pique: a[k + 7] }; }),
            auto: a[u] ? { desde: a[u + 1], carril: a[u + 2] ? 1 : 0, dir: a[u + 3] < 0 ? -1 : 1, x: a[u + 4] / K } : null },
        entradas: [0, 1, 2, 3].map((i) => entradaDe(a[n + i * 3], a[n + i * 3 + 1], a[n + i * 3 + 2])), acuses: a.slice(n + 12),
    };
}

/** Las últimas entradas van juntas: si un mensaje se pierde, el siguiente las trae. */
const REPETIDAS = 6;
export function empacarEntradas(ultima: number, lista: readonly Entrada[]): string {
    const l = lista.slice(-REPETIDAS), relleno = Array.from({ length: REPETIDAS - l.length }, () => QUIETO);
    return `E${JSON.stringify([ultima, ...[...relleno, ...l].flatMap((e) => [e.x, e.y, boton(e)])])}`;
}
export function desempacarEntradas(t: string): { ultima: number; lista: Entrada[] } | null {
    if (t[0] !== "E") return null;
    const a = enteros(t.slice(1), 1 + REPETIDAS * 3);
    return a && a[0] >= 0 && a[0] < 1e9 ? { ultima: a[0], lista: Array.from({ length: REPETIDAS }, (_, i) => entradaDe(a[1 + i * 3], a[2 + i * 3], a[3 + i * 3])) } : null;
}

/** Del lado de quien lleva el partido: la fila de entradas de una persona a distancia. */
export class Fila {
    private cola = new Map<number, Entrada>(); private actual: Entrada = QUIETO; contada = 0;
    recibir(ultima: number, lista: readonly Entrada[]) {
        // Muy lejos de lo esperado (volvió de una pausa, o recién llega): se empieza desde lo que trae.
        if (this.contada === 0 || Math.abs(ultima - this.contada) > 120) { this.cola.clear(); this.contada = Math.max(0, ultima - lista.length); }
        lista.forEach((e, i) => { const n = ultima - lista.length + 1 + i; if (n > this.contada) this.cola.set(n, e); });
    }
    /** La entrada de este paso. Si no ha llegado, sigue la anterior; si se juntan, se adelanta para no acumular retraso. */
    tomar(): Entrada {
        while (this.cola.size > 7) this.sacar();
        this.sacar();
        return this.actual;
    }
    private sacar() {
        if (!this.cola.size) return;
        let n = this.contada + 1; while (!this.cola.has(n)) n++;
        this.actual = this.cola.get(n)!; this.cola.delete(n); this.contada = n;
    }
}

/** Del lado de quien se sumó: el partido adelantado con lo propio, y la diferencia que se disimula de a poco al corregir. */
export class Adelanto {
    estado: Estado | null = null;
    /** La última foto tal como llegó: de aquí salen los goles y el final, que no se adivinan. */
    oficial: Estado | null = null;
    numero = 0;
    private propias: { n: number; e: Entrada }[] = []; private otras: Entrada[] = [QUIETO, QUIETO, QUIETO, QUIETO]; private ultimaFoto = -1;
    /** Cuánto se ve corrido cada cuerpo (balón y jugadores) respecto de lo corregido. */
    corrido: { x: number; y: number }[] = Array.from({ length: 5 }, () => ({ x: 0, y: 0 }));
    constructor(private readonly yo: number) {}
    get ultimas(): Entrada[] { return this.propias.map((p) => p.e); }
    avanzar(e: Entrada): Suceso[] {
        this.propias.push({ n: ++this.numero, e });
        if (this.propias.length > 90) this.propias.shift();
        for (const c of this.corrido) { c.x *= 0.86; c.y *= 0.86; }
        return this.estado ? paso(this.estado, this.otras.map((o, i) => (i === this.yo ? e : o))) : [];
    }
    /** Devuelve si la foto servía. */
    corregir(f: Foto): boolean {
        // Una foto vieja que llegó tarde no sirve, salvo que haya empezado otro partido.
        if (f.estado.t <= this.ultimaFoto && f.estado.t > 30) return false;
        this.ultimaFoto = f.estado.t; this.oficial = f.estado;
        const antes = this.estado, e = copiar(f.estado), visto = f.acuses[this.yo] ?? 0;
        this.otras = f.entradas;
        this.propias = this.propias.filter((p) => p.n > visto);
        // Tras el pitazo final o un gol no se adelanta: mostrar un gol que no fue sería peor que esperar.
        for (const p of this.propias.slice(-45)) { if (e.fase !== "juego" && e.fase !== "saque") break; const t = copiar(e); if (paso(t, this.otras.map((o, i) => (i === this.yo ? p.e : o))).some((s) => s.que === "gol" || s.que === "fin")) break; Object.assign(e, t); }
        if (antes) {
            const a = [antes.balon, ...antes.jugadores], b = [e.balon, ...e.jugadores];
            this.corrido.forEach((c, i) => { c.x += a[i].x - b[i].x; c.y += a[i].y - b[i].y; if (Math.abs(c.x) + Math.abs(c.y) > 140) c.x = c.y = 0; });
        }
        this.estado = e;
        return true;
    }
}
