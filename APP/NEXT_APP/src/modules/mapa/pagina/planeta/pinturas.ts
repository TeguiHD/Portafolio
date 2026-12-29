/** Cómo se ve cada fila del mundo sobre el mapa. */
import type { CorteMundo } from "../../cortes/tipos-mundo";
import type { Grave, SismoMundo } from "../../planeta/tipos";
import type { Minuto } from "../../tipos";
import type { Caja, Lienzo, Pintura } from "../lienzo";

const VUELTA = Math.PI * 2;
/** Muy de lejos el mundo cabe más de una vez a lo ancho: el punto va en cada copia, para que ninguna parezca vacía. */
export function copias(m: Lienzo, la: number, lo: number, r: number, dibuja: (x: number, y: number) => void): void {
    const [x, y] = m.aPantalla(la, lo), e = m.escala;
    if (y < -r || y > m.h + r) return;
    for (let k = Math.ceil((-r - x) / e); x + k * e <= m.w + r; k++) dibuja(x + k * e, y);
}

/** El radio dobla la energía cada tanto, como en Chile. */
const radio = (m: number) => 3 + 0.9 * 2 ** (m - 2.5);
export function pintaSismosMundo(sismos: readonly SismoMundo[], ahora: Minuto): Pintura {
    // Los chicos encima de los grandes: si no, un 7 los tapa.
    const orden = [...sismos].sort((a, b) => b.m - a.m);
    return {
        alto(c, m) {
            c.strokeStyle = c.fillStyle = m.colores.sismo; c.lineWidth = 2;
            const k = Math.min(1, 0.45 + (m.z - 1) * 0.14);
            for (const s of orden) {
                const r = radio(s.m) * k, edad = Math.min(1, (ahora - s.t) / (7 * 1440));
                copias(m, s.la, s.lo, r, (x, y) => {
                    c.beginPath(); c.arc(x, y, r, 0, VUELTA);
                    c.globalAlpha = 0.16 * (1 - 0.7 * edad); c.fill();
                    c.globalAlpha = 1 - 0.6 * edad; c.stroke();
                });
            }
        },
    };
}

/** Un rombo, rojo o amarillo: por la forma no se confunde con un sismo ni con el fuego. */
export function pintaGraves(graves: readonly Grave[]): Pintura {
    const orden = [...graves].sort((a, b) => a.nivel - b.nivel), lado = (g: Grave) => (g.nivel === 3 ? 12 : 9.5);
    return {
        ocupa: (m) => orden.map((g): Caja => { const [x, y] = m.aPantalla(g.la, g.lo), r = lado(g); return [x - r, y - r, x + r, y + r]; }),
        alto(c, m) {
            for (const g of orden) {
                const r = lado(g);
                copias(m, g.la, g.lo, r, (x, y) => {
                    c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath();
                    c.lineJoin = "round"; c.lineWidth = 4; c.strokeStyle = m.colores.tierra; c.stroke();
                    c.fillStyle = g.nivel === 3 ? m.colores.roja : m.colores.amarilla; c.fill();
                });
            }
        },
    };
}

/** Un disco con una barra, como la señal de no pasar; con paso a medias, solo el borde. Tampoco se confunde por el color. */
export function pintaCortes(cortes: readonly CorteMundo[]): Pintura {
    const orden = [...cortes].sort((a, b) => Number(a.e === "cerrado") - Number(b.e === "cerrado")), radioDe = (m: Lienzo) => Math.min(9, 5 + Math.max(0, m.z - 1) * 0.8);
    return {
        ocupa: (m) => orden.map((x): Caja => { const [a, b] = m.aPantalla(x.la, x.lo), r = radioDe(m); return [a - r, b - r, a + r, b + r]; }),
        alto(c, m) {
            const r = radioDe(m);
            for (const x of orden) copias(m, x.la, x.lo, r, (a, b) => {
                const cerrado = x.e === "cerrado";
                c.beginPath(); c.arc(a, b, r, 0, VUELTA); c.lineWidth = 4; c.strokeStyle = m.colores.tierra; c.stroke();
                c.fillStyle = cerrado ? m.colores.roja : m.colores.tierra; c.fill();
                if (!cerrado) { c.lineWidth = 2; c.strokeStyle = m.colores.roja; c.stroke(); }
                c.fillStyle = cerrado ? m.colores.tierra : m.colores.roja; c.fillRect(a - r * 0.55, b - Math.max(1, r * 0.16), r * 1.1, Math.max(2, r * 0.32));
            });
        },
    };
}
