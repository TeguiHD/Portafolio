/** Cómo se ve cada indicador sobre el mapa. */
import type { Aire, Estacion, Luz, Lugar, Minuto, Rio, Sismo } from "../tipos";
import { proyecta, type Caja, type Lienzo, type Pintura } from "./lienzo";
import { lee, type Campo } from "./malla";

const HORA = 60, VUELTA = Math.PI * 2;
/** Un foco de más de 12 horas ya no se dibuja como fuego vivo. */
export const RECIENTE = 12 * HORA;

const caja = (x: number, y: number, r: number): Caja => [x - r, y - r, x + r, y + r];
const seVe = (m: Lienzo, x: number, y: number, r = 30) => x > -r && y > -r && x < m.w + r && y < m.h + r;

function punto(c: CanvasRenderingContext2D, m: Lienzo, x: number, y: number, r: number, color: string): void {
    c.beginPath(); c.arc(x, y, r, 0, VUELTA); c.fillStyle = color; c.fill();
    c.lineWidth = 2; c.strokeStyle = m.colores.tierra; c.stroke();
}

const radioFuego = (l: Lugar) => 4 + Math.sqrt(l.f) * 1.6;
export function pintaFuego(lugares: readonly Lugar[], ahora: Minuto): Pintura {
    const color = (m: Lienzo, u: Minuto) => (ahora - u > RECIENTE ? m.colores.brasa : m.colores.fuego), cerca = (m: Lienzo) => m.z > 8.5;
    return {
        ocupa: (m) => (cerca(m) ? [] : lugares.map((l) => caja(...m.aPantalla(l.la, l.lo), radioFuego(l) + 2))),
        alto(c, m) {
            for (const l of lugares) {
                if (cerca(m)) {
                    // De cerca, cada foco ocupa los 375 metros que mide el satélite.
                    for (const [la, lo, t] of l.p) {
                        const [x, y] = m.aPantalla(la, lo), r = Math.max(4, ((0.1875 / 40075) * m.escala) / Math.cos((la * Math.PI) / 180));
                        if (!seVe(m, x, y)) continue;
                        c.globalAlpha = 0.75; c.fillStyle = color(m, t); c.fillRect(x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1;
                        // El borde lo separa del fondo: las plantaciones son casi del mismo color.
                        c.strokeStyle = m.colores.marca; c.lineWidth = 1.2; c.strokeRect(x - r, y - r, 2 * r, 2 * r);
                    }
                    continue;
                }
                const [x, y] = m.aPantalla(l.la, l.lo), r = radioFuego(l);
                if (!seVe(m, x, y)) continue;
                c.globalAlpha = 0.22; c.fillStyle = color(m, l.u); c.beginPath(); c.arc(x, y, r * 2.1, 0, VUELTA); c.fill(); c.globalAlpha = 1;
                punto(c, m, x, y, r, color(m, l.u));
            }
        },
    };
}

/** El radio dobla la energía cada tanto: un 7 se ve mucho mayor que un 5, como corresponde. */
const radioSismo = (s: Sismo) => 3 + 0.9 * 2 ** (s.m - 2.5);
export function pintaSismos(sismos: readonly Sismo[], ahora: Minuto): Pintura {
    return {
        alto(c, m) {
            for (const s of sismos) {
                const [x, y] = m.aPantalla(s.la, s.lo), r = radioSismo(s);
                if (!seVe(m, x, y, r)) continue;
                const edad = (ahora - s.t) / (7 * 24 * HORA);
                c.strokeStyle = c.fillStyle = m.colores.sismo;
                c.globalAlpha = 0.16 * (1 - 0.7 * edad); c.beginPath(); c.arc(x, y, r, 0, VUELTA); c.fill();
                c.globalAlpha = 1 - 0.6 * edad; c.lineWidth = 2; c.stroke();
            }
        },
    };
}

/** Material particulado fino del promedio de 24 horas, el que se compara con la norma. */
export const mp25 = (e: Estacion) => e.m.find((x) => x.q === "mp25" && x.h === 24);
export function pintaAire(aire: Aire, norma: number): Pintura {
    const con = aire.estaciones.flatMap((e) => { const v = mp25(e); return v ? [{ e, v: v.x, atrasado: v.atrasado }] : []; }).sort((a, b) => a.v - b.v), radio = (m: Lienzo) => (m.z > 7 ? 15 : 7);
    return {
        ocupa: (m) => con.map(({ e }) => caja(...m.aPantalla(e.la, e.lo), radio(m) + 2)),
        alto(c, m) {
            c.textAlign = "center"; c.textBaseline = "middle"; c.font = `700 12px ${getComputedStyle(m.lienzo).fontFamily}`;
            for (const { e, v, atrasado } of con) {
                const [x, y] = m.aPantalla(e.la, e.lo), r = radio(m);
                if (!seVe(m, x, y)) continue;
                c.globalAlpha = atrasado ? 0.5 : 1;
                punto(c, m, x, y, r, m.colores.tierra);
                c.globalAlpha = (atrasado ? 0.5 : 1) * (0.25 + 0.75 * Math.min(1, v / (2 * norma))); c.fillStyle = m.colores.aire; c.beginPath(); c.arc(x, y, r, 0, VUELTA); c.fill();
                c.globalAlpha = 1;
                if (v > norma) { c.lineWidth = 2.5; c.strokeStyle = m.colores.nombre; c.stroke(); }
                if (r > 10) { c.fillStyle = v > norma ? m.colores.tinta : m.colores.nombre; c.fillText(String(Math.round(v)), x, y + 0.5); }
            }
        },
    };
}

export type Centros = ReadonlyMap<number, { n: string; la: number; lo: number }>;
const radioLuz = (n: number) => 2.5 + Math.sqrt(n) * 0.42;
export function pintaLuz(luz: Luz, centros: Centros): Pintura {
    const con = luz.comunas.flatMap(([k, n]) => { const c = centros.get(k); return c ? [{ ...c, clientes: n }] : []; }).sort((a, b) => b.clientes - a.clientes);
    return {
        ocupa: (m) => con.filter((x) => x.clientes > 200).map((x) => caja(...m.aPantalla(x.la, x.lo), Math.min(14, radioLuz(x.clientes)))),
        alto(c, m) {
            const k = Math.min(1.8, Math.max(1, 1 + (m.z - 6) * 0.2));
            for (const x of con) {
                const [px, py] = m.aPantalla(x.la, x.lo), r = radioLuz(x.clientes) * k;
                if (!seVe(m, px, py, r)) continue;
                c.globalAlpha = 0.45; c.fillStyle = m.colores.luz; c.beginPath(); c.arc(px, py, r, 0, VUELTA); c.fill();
                c.globalAlpha = 1; c.lineWidth = 1.5; c.strokeStyle = m.colores.luz; c.stroke();
            }
        },
    };
}

export function pintaRios(alertas: readonly Rio[]): Pintura {
    const orden = [...alertas].sort((a, b) => a.nivel - b.nivel);
    return {
        ocupa: (m) => orden.map((r) => caja(...m.aPantalla(r.la, r.lo), 10)),
        alto(c, m) {
            for (const r of orden) {
                const [x, y] = m.aPantalla(r.la, r.lo), t = 8 + r.nivel;
                if (!seVe(m, x, y)) continue;
                // Gota: la forma distingue los ríos del fuego aunque no se vea el color.
                c.beginPath(); c.moveTo(x, y - t * 1.25); c.quadraticCurveTo(x + t, y - t * 0.1, x + t * 0.72, y + t * 0.42); c.arc(x, y + t * 0.3, t * 0.73, 0.15, Math.PI - 0.15); c.quadraticCurveTo(x - t, y - t * 0.1, x, y - t * 1.25); c.closePath();
                c.fillStyle = m.colores[(["azul", "amarilla", "roja"] as const)[r.nivel - 1]!]; c.fill(); c.lineWidth = 2; c.strokeStyle = m.colores.tierra; c.stroke();
            }
        },
    };
}

/** Color y opacidad por tramos: `[valor, r, g, b, a]`. */
export type Rampa = readonly (readonly [v: number, r: number, g: number, b: number, a: number])[];
/** Azul bajo 10°, casi nada cerca de 15° y rojo sobre 30°: lo templado no pinta el mapa. */
export const RAMPA_TEMPERATURA: Rampa = [[-10, 45, 74, 160, 0.88], [2, 74, 132, 206, 0.74], [10, 132, 178, 214, 0.42], [15, 190, 190, 176, 0.14], [21, 240, 178, 92, 0.42], [28, 232, 112, 48, 0.72], [38, 178, 32, 36, 0.9]];
export const RAMPA_LLUVIA: Rampa = [[0.15, 60, 130, 220, 0], [0.6, 60, 130, 220, 0.34], [4, 48, 104, 206, 0.62], [15, 60, 62, 168, 0.82], [40, 92, 34, 128, 0.92]];

export function tono(r: Rampa, v: number): [number, number, number, number] {
    if (v <= r[0]![0]) return [r[0]![1], r[0]![2], r[0]![3], r[0]![4]];
    const i = r.findIndex((p) => p[0] >= v);
    if (i < 0) { const u = r.at(-1)!; return [u[1], u[2], u[3], u[4]]; }
    const a = r[i - 1]!, b = r[i]!, k = (v - a[0]) / (b[0] - a[0]), mezcla = (j: 1 | 2 | 3 | 4) => a[j] + (b[j] - a[j]) * k;
    return [mezcla(1), mezcla(2), mezcla(3), mezcla(4)];
}

/** De 0 en el borde de la malla a 1 a poco más de un grado de él: la capa se desvanece en vez de terminar en un corte recto. */
export function orilla(m: Campo["malla"], la: number, lo: number): number {
    return Math.max(0, Math.min(1, Math.min(m.lat0 - la, la - (m.lat0 - (m.ny - 1) * m.paso), lo - m.lon0, m.lon0 + (m.nx - 1) * m.paso - lo) / 1.2));
}

/** Un campo continuo (temperatura, lluvia). La malla va por latitud y el mapa estira hacia los polos: cada fila se ubica donde le toca. */
export function pintaCampo(campo: Campo, rampa: Rampa, soloChile = false): Pintura {
    const { malla: m } = campo, este = m.lon0 + (m.nx - 1) * m.paso, sur = m.lat0 - (m.ny - 1) * m.paso, [x0, y0] = proyecta(m.lat0, m.lon0), [x1, y1] = proyecta(sur, este);
    const W = m.nx * 4, H = Math.round((W * (y1 - y0)) / (x1 - x0)), hoja = document.createElement("canvas");
    hoja.width = W; hoja.height = H;
    const c2 = hoja.getContext("2d")!, img = c2.createImageData(W, H);
    for (let j = 0, k = 0; j < H; j++) {
        const la = (Math.atan(Math.sinh(Math.PI * (1 - 2 * (y0 + ((j + 0.5) / H) * (y1 - y0))))) * 180) / Math.PI;
        for (let i = 0; i < W; i++, k += 4) {
            const v = lee(campo, la, m.lon0 + ((i + 0.5) / W) * (este - m.lon0));
            if (v === null) continue;
            const [r, g, b, a] = tono(rampa, v);
            img.data[k] = r; img.data[k + 1] = g; img.data[k + 2] = b; img.data[k + 3] = a * 255 * orilla(m, la, m.lon0 + ((i + 0.5) / W) * (este - m.lon0));
        }
    }
    c2.putImageData(img, 0, 0);
    return {
        bajo(c, l) {
            // El ancho sale de los grados y no de la otra esquina: con el mundo dando la vuelta, esa podría caer en la copia de al lado.
            const [cx] = l.aPantalla(m.lat0, (m.lon0 + este) / 2), ancho = ((este - m.lon0) / 360) * l.escala, ax = cx - ancho / 2, bx = ax + ancho, ay = l.aPantalla(m.lat0, m.lon0)[1], by = l.aPantalla(sur, m.lon0)[1];
            if (soloChile) l.recortaChile(c);
            c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(hoja, ax, ay, bx - ax, by - ay);
        },
    };
}

/** Flechas quietas: lo que se ve con el movimiento apagado, y siempre a lo lejos. */
export function pintaFlechas(viento: Campo): Pintura {
    return {
        bajo(c, m) {
            const P = 44;
            c.strokeStyle = m.colores.viento; c.lineCap = "round"; c.lineWidth = 1.5; c.beginPath();
            for (let y = P / 2; y < m.h; y += P) for (let x = P / 2; x < m.w; x += P) {
                const [la, lo] = m.aMundo(x, y), u = lee(viento, la, lo, 0), v = lee(viento, la, lo, 1);
                if (u === null || v === null) continue;
                const s = Math.hypot(u, v);
                if (s < 4) continue;
                const l = Math.min(17, 5 + s * 0.24), dx = (u / s) * l, dy = (-v / s) * l, a = Math.atan2(dy, dx);
                c.moveTo(x - dx / 2, y - dy / 2); c.lineTo(x + dx / 2, y + dy / 2);
                for (const g of [2.5, -2.5]) { c.moveTo(x + dx / 2, y + dy / 2); c.lineTo(x + dx / 2 + 5 * Math.cos(a + g), y + dy / 2 + 5 * Math.sin(a + g)); }
            }
            c.stroke();
        },
    };
}

/** El lugar elegido. Con `metros`, además el círculo donde de verdad está la persona. */
export function pintaMarca(la: number, lo: number, metros = 0): Pintura {
    return {
        ocupa: (m) => [caja(...m.aPantalla(la, lo), 12)],
        alto(c, m) {
            const [x, y] = m.aPantalla(la, lo), radio = Math.abs(m.aPantalla(la + metros / 111_195, lo)[1] - y);
            if (radio > 14) { c.beginPath(); c.arc(x, y, radio, 0, VUELTA); c.globalAlpha = 0.14; c.fillStyle = m.colores.marca; c.fill(); c.globalAlpha = 0.8; c.lineWidth = 1.5; c.strokeStyle = m.colores.marca; c.stroke(); c.globalAlpha = 1; }
            c.beginPath(); c.arc(x, y, 9, 0, VUELTA); c.lineWidth = 6; c.strokeStyle = m.colores.tierra; c.stroke();
            c.lineWidth = 3; c.strokeStyle = m.colores.marca; c.stroke();
        },
    };
}
