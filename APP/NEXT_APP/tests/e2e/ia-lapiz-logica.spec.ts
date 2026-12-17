import { expect, test } from "@playwright/test";
import { encuadre, lapizAbajo, UnEuro, type PuntoMano } from "../../src/modules/ia/lapiz/trazos";

/** «Lápiz»: el gesto que baja el lápiz, el suavizado de la punta del dedo y el encuadre del dibujo que se envía a leer. */

/** Una mano de 21 puntos (MediaPipe) con la muñeca abajo, el índice y el medio estirados o doblados. */
function mano({ indice, medio }: { indice: boolean; medio: boolean }): PuntoMano[] {
    const p: PuntoMano[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.8, z: 0 }));
    const dedo = (base: number, x: number, estirado: boolean) => {
        // MCP, PIP, DIP y punta: hacia arriba si está estirado; si no, la punta vuelve hacia la palma.
        const ys = estirado ? [0.6, 0.5, 0.42, 0.35] : [0.6, 0.52, 0.58, 0.64];
        ys.forEach((y, k) => { p[base + k] = { x, y, z: 0 }; });
    };
    p[0] = { x: 0.5, y: 0.85, z: 0 };
    dedo(1, 0.38, false);
    dedo(5, 0.45, indice);
    dedo(9, 0.5, medio);
    dedo(13, 0.55, false);
    dedo(17, 0.6, false);
    return p;
}

test.describe("lápiz: trazos", () => {
    test("el índice estirado con el medio doblado baja el lápiz; con los dos estirados o la mano cerrada, no", () => {
        expect(lapizAbajo(mano({ indice: true, medio: false }))).toBe(true);
        expect(lapizAbajo(mano({ indice: true, medio: true }))).toBe(false);
        expect(lapizAbajo(mano({ indice: false, medio: false }))).toBe(false);
    });

    test("el filtro One Euro quita el temblor de un punto quieto y sigue un movimiento rápido sin quedarse atrás", () => {
        const f = new UnEuro();
        let semilla = 5;
        const ruido = () => (((semilla = (semilla * 16807) % 2147483647) / 2147483647) - 0.5) * 0.02;
        const quieto: number[] = [];
        for (let i = 0; i < 60; i++) quieto.push(f.filtrar(0.5 + ruido(), i / 30));
        const desvio = (xs: number[]) => Math.sqrt(xs.reduce((s, x) => s + (x - 0.5) ** 2, 0) / xs.length);
        expect(desvio(quieto.slice(20))).toBeLessThan(0.003);
        // Un salto sostenido: a los 10 cuadros ya está a menos de un 5 % del destino.
        let ultimo = 0;
        for (let i = 60; i < 70; i++) ultimo = f.filtrar(0.9, i / 30);
        expect(Math.abs(ultimo - 0.9)).toBeLessThan(0.02);
    });

    test("el encuadre recorta los trazos con margen y conserva la proporción", () => {
        const e = encuadre([[{ x: 0.2, y: 0.4 }, { x: 0.6, y: 0.5 }]], 512, 256, 24)!;
        // 0,4 × 0,1 de ancho por alto: manda el ancho (464 px útiles).
        expect(e.escala).toBeCloseTo(464 / 0.4, 5);
        const a = e.punto({ x: 0.2, y: 0.4 }), b = e.punto({ x: 0.6, y: 0.5 });
        expect(a.x).toBeCloseTo(24, 5);
        expect(b.x).toBeCloseTo(488, 5);
        expect((a.y + b.y) / 2).toBeCloseTo(128, 5);
        expect(encuadre([], 512, 256, 24)).toBeNull();
        // Un solo punto (un toque): se centra sin dividir por cero.
        const punto = encuadre([[{ x: 0.3, y: 0.3 }]], 512, 256, 24)!;
        expect(punto.punto({ x: 0.3, y: 0.3 })).toEqual({ x: 256, y: 128 });
    });
});

test("el encuadre respeta la proporción del lienzo: un círculo dibujado en uno ancho sigue redondo", () => {
    // En un lienzo de 2:1, un círculo mide en coordenadas normalizadas la mitad de ancho que de alto.
    const circulo = Array.from({ length: 33 }, (_, i) => {
        const a = (i / 32) * Math.PI * 2;
        return { x: 0.5 + 0.1 * Math.cos(a), y: 0.5 + 0.2 * Math.sin(a) };
    });
    const e = encuadre([circulo], 512, 256, 28, 2)!;
    const ps = circulo.map(e.punto);
    const ancho = Math.max(...ps.map((p) => p.x)) - Math.min(...ps.map((p) => p.x));
    const alto = Math.max(...ps.map((p) => p.y)) - Math.min(...ps.map((p) => p.y));
    expect(ancho / alto).toBeCloseTo(1, 2);
    expect(alto).toBeCloseTo(256 - 2 * 28, 1);
});
