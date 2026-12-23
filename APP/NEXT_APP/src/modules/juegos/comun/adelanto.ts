/**
 * Jugar por enlace sin sentir la demora. Quien creó la sala lleva el partido y manda fotos del estado; los demás mandan lo que
 * aprietan. Cada quien ve lo suyo al instante: adelanta el partido con sus propias entradas y, al llegar una foto, vuelve a ese
 * momento y repite lo que aún no estaba contado. Sirve para cualquier juego que avance de a un paso y dé siempre lo mismo.
 */

/** Del lado de quien lleva el partido: la fila de entradas de una persona a distancia. */
export class FilaDe<E> {
    private cola = new Map<number, E>(); contada = 0;
    constructor(private actual: E) {}
    recibir(ultima: number, lista: readonly E[]) {
        // Muy lejos de lo esperado (volvió de una pausa, o recién llega): se empieza desde lo que trae.
        if (this.contada === 0 || Math.abs(ultima - this.contada) > 120) { this.cola.clear(); this.contada = Math.max(0, ultima - lista.length); }
        lista.forEach((e, i) => { const n = ultima - lista.length + 1 + i; if (n > this.contada) this.cola.set(n, e); });
    }
    /** La entrada de este paso. Si no ha llegado, sigue la anterior; si se juntan, se adelanta para no acumular retraso. */
    tomar(): E {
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

export interface ReglasDe<S, E, X> {
    quieta: E; puestos: number;
    copiar(e: S): S;
    paso(e: S, entradas: readonly E[]): X[];
    /** Un gol o el final no se adivinan: mostrar uno que no fue sería peor que esperar. */
    seAdelanta(e: S): boolean; corta(x: X): boolean;
    /** Lo que se mueve: su corrección se disimula de a poco. Si se corrió más que `salto`, se corrige de una vez. */
    cuerpos(e: S): { x: number; y: number }[]; salto: number;
}
interface FotoDe<S, E> { estado: S; entradas: E[]; /** Hasta qué entrada de cada puesto está contada. */ acuses: number[] }

/** Del lado de quien se sumó: el partido adelantado con lo propio, y la diferencia que se disimula al corregir. */
export class AdelantoDe<S extends { t: number }, E, X> {
    estado: S | null = null;
    /** La última foto tal como llegó: de aquí salen los goles y el final. */
    oficial: S | null = null;
    numero = 0;
    private propias: { n: number; e: E }[] = []; private otras: E[]; private ultimaFoto = -1;
    /** Cuánto se ve corrido cada cuerpo respecto de lo corregido. */
    corrido: { x: number; y: number }[] = [];
    constructor(private readonly yo: number, private readonly r: ReglasDe<S, E, X>) { this.otras = Array.from({ length: r.puestos }, () => r.quieta); }
    get ultimas(): E[] { return this.propias.map((p) => p.e); }
    private con(e: E): E[] { return this.otras.map((o, i) => (i === this.yo ? e : o)); }
    avanzar(e: E): X[] {
        this.propias.push({ n: ++this.numero, e });
        if (this.propias.length > 90) this.propias.shift();
        for (const c of this.corrido) { c.x *= 0.86; c.y *= 0.86; }
        return this.estado ? this.r.paso(this.estado, this.con(e)) : [];
    }
    /** Devuelve si la foto servía. */
    corregir(f: FotoDe<S, E>): boolean {
        // Una foto vieja que llegó tarde no sirve, salvo que haya empezado otro partido.
        if (f.estado.t <= this.ultimaFoto && f.estado.t > 30) return false;
        this.ultimaFoto = f.estado.t; this.oficial = f.estado;
        const { r } = this, antes = this.estado, e = r.copiar(f.estado), visto = f.acuses[this.yo] ?? 0;
        this.otras = f.entradas;
        this.propias = this.propias.filter((p) => p.n > visto);
        for (const p of this.propias.slice(-45)) { if (!r.seAdelanta(e)) break; const t = r.copiar(e); if (r.paso(t, this.con(p.e)).some((x) => r.corta(x))) break; Object.assign(e, t); }
        if (antes) {
            const a = r.cuerpos(antes), b = r.cuerpos(e);
            this.corrido = b.map((q, i) => { const c = this.corrido[i] ?? { x: 0, y: 0 }, x = c.x + a[i].x - q.x, y = c.y + a[i].y - q.y; return Math.abs(x) + Math.abs(y) > r.salto ? { x: 0, y: 0 } : { x, y }; });
        }
        this.estado = e;
        return true;
    }
}

/** Una lista de enteros de largo exacto, o null: lo que llega viene de otro navegador. */
export const enteros = (t: string, n: number): number[] | null => { try { const a = JSON.parse(t) as unknown; return Array.isArray(a) && a.length === n && a.every((x) => Number.isInteger(x)) ? (a as number[]) : null; } catch { return null; } };
