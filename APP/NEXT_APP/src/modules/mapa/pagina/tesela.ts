/**
 * Lee una tesela vectorial (MVT 2) y se queda solo con las capas y propiedades que el mapa dibuja.
 * Los trazos salen de 0 a 1 dentro de la tesela.
 */
export interface Figura {
    /** 1 punto, 2 línea, 3 superficie. */
    tipo: number;
    p: Record<string, string | number | boolean>;
    trazos: { xy: number[]; cerrado: boolean }[];
}

const texto = new TextDecoder();

class Lector {
    constructor(readonly b: Uint8Array, public i = 0, public fin = b.length) {}

    entero(): number {
        let r = 0, m = 1;
        for (;;) {
            if (this.i >= this.b.length) throw new RangeError("tesela cortada");
            const x = this.b[this.i++]!;
            r += (x & 127) * m;
            if (x < 128) return r;
            m *= 128;
            if (m > 2 ** 63) throw new RangeError("número demasiado largo");
        }
    }

    /** El entero con signo de la norma (zigzag). */
    conSigno(): number {
        const n = this.entero();
        return n % 2 ? -(n + 1) / 2 : n / 2;
    }

    parte(): Lector {
        const largo = this.entero(), desde = this.i;
        this.i += largo;
        if (this.i > this.b.length) throw new RangeError("tesela cortada");
        return new Lector(this.b, desde, desde + largo);
    }

    texto(): string {
        const p = this.parte();
        return texto.decode(this.b.subarray(p.i, p.fin));
    }

    salta(forma: number): void {
        if (forma === 0) this.entero();
        else if (forma === 1) this.i += 8;
        else if (forma === 2) this.parte();
        else if (forma === 5) this.i += 4;
        else throw new RangeError(`forma ${forma} desconocida`);
    }

    get quedan(): boolean {
        return this.i < this.fin;
    }
}

function valor(l: Lector): string | number | boolean {
    let v: string | number | boolean = "";
    const vista = new DataView(l.b.buffer, l.b.byteOffset);
    while (l.quedan) {
        const g = l.entero(), k = g >> 3;
        if (k === 1) v = l.texto();
        else if (k === 2) { v = vista.getFloat32(l.i, true); l.i += 4; }
        else if (k === 3) { v = vista.getFloat64(l.i, true); l.i += 8; }
        else if (k === 6) v = l.conSigno();
        else if (k === 7) v = l.entero() === 1;
        else v = l.entero();
    }
    return v;
}

function trazos(l: Lector, lado: number): Figura["trazos"] {
    const salida: Figura["trazos"] = [];
    let x = 0, y = 0;
    while (l.quedan) {
        const orden = l.entero(), que = orden & 7, veces = orden >> 3;
        if (que === 7) {
            const u = salida.at(-1);
            if (u) u.cerrado = true;
            continue;
        }
        for (let i = 0; i < veces; i++) {
            x += l.conSigno();
            y += l.conSigno();
            if (que === 1) salida.push({ xy: [x / lado, y / lado], cerrado: false });
            else salida.at(-1)?.xy.push(x / lado, y / lado);
        }
    }
    return salida;
}

export function leeTesela(bytes: Uint8Array, capas: ReadonlySet<string>, propiedades: ReadonlySet<string>): Record<string, Figura[]> {
    const salida: Record<string, Figura[]> = {}, l = new Lector(bytes);
    while (l.quedan) {
        const g = l.entero();
        if (g !== 26) { l.salta(g & 7); continue; }
        const capa = l.parte(), claves: string[] = [], valores: Figura["p"][string][] = [], crudas: Lector[] = [];
        let nombre = "", lado = 4096;
        while (capa.quedan) {
            const h = capa.entero(), k = h >> 3;
            if (k === 1) nombre = capa.texto();
            else if (k === 2) crudas.push(capa.parte());
            else if (k === 3) claves.push(capa.texto());
            else if (k === 4) valores.push(valor(capa.parte()));
            else if (k === 5) lado = capa.entero();
            else capa.salta(h & 7);
        }
        if (!capas.has(nombre)) continue;
        salida[nombre] = crudas.map((c) => {
            const f: Figura = { tipo: 0, p: {}, trazos: [] };
            while (c.quedan) {
                const h = c.entero(), k = h >> 3;
                if (k === 2) {
                    const t = c.parte();
                    while (t.quedan) {
                        const clave = claves[t.entero()], v = valores[t.entero()];
                        if (clave !== undefined && v !== undefined && propiedades.has(clave)) f.p[clave] = v;
                    }
                } else if (k === 3) f.tipo = c.entero();
                else if (k === 4) f.trazos = trazos(c.parte(), lado);
                else c.salta(h & 7);
            }
            return f;
        });
    }
    return salida;
}
