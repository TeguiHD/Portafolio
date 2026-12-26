import { expect, test } from "@playwright/test";
import { BANDAS, bandas, cortar, cuantoHablo, deQuien, escuchar, HZ, repartir, turnosDe, type Modelos, type Pedazo } from "../../src/modules/ia/voz/quienes";
import { analizar, srt, textoPorTurnos, trozos, type Palabra } from "../../src/modules/ia/voz/analisis";

/**
 * Quién habla en «Voz»: cortar en pedazos, juntar huellas parecidas y repartir las palabras. Los modelos de verdad se prueban en el navegador
 * (ia.spec.ts); aquí van huellas hechas a mano, con su ruido, para fijar lo que hace el código.
 */
const azar = (s: number) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const unir = (v: number[]) => { const l = Math.hypot(...v); return Float32Array.from(v, (x) => x / l); };
/** Una voz: una dirección al azar en 64 dimensiones; cada pedazo suyo, esa dirección con algo de ruido. */
function voces(n: number, semilla = 3) {
    const r = azar(semilla), base = Array.from({ length: n }, () => unir(Array.from({ length: 64 }, () => r() - 0.5)));
    return (k: number, ruido = 0.1) => unir([...base[k]].map((x) => x + (r() - 0.5) * ruido * 2));
}
/** [persona, segundos, silencio antes] → pedazos seguidos. */
function pedazos(turnos: [number, number, number][], voz: (k: number, ruido?: number) => Float32Array, ruido = 0.1): Pedazo[] {
    let t = 0; return turnos.map(([k, s, antes]) => { const de = Math.round((t + antes) * 50), a = de + Math.round(s * 50); t = a / 50; return { de, a, sigue: antes === 0, huella: voz(k, ruido) }; });
}
const palabras = (t: string, inicio = 0, cada = 0.4): Palabra[] => t.split(" ").map((texto, i) => ({ texto, inicio: inicio + i * cada, fin: inicio + i * cada + cada * 0.8 }));

test.describe("quién habla", () => {
    test("las bandas: 80 por cada 10 ms, sin el promedio, y un tono agudo pesa más arriba que uno grave", () => {
        const tono = (f: number) => Float32Array.from({ length: HZ }, (_, i) => Math.sin((2 * Math.PI * f * i) / HZ) * (i < HZ / 2 ? 0.02 : 0.3));
        const { datos, cuadros } = bandas(tono(300));
        expect(cuadros).toBe(98);
        expect(datos).toHaveLength(98 * BANDAS);
        for (const b of [0, 20, 79]) { let s = 0; for (let t = 0; t < cuadros; t++) s += datos[t * BANDAS + b]; expect(Math.abs(s / cuadros)).toBeLessThan(1e-3); }
        // La banda donde más sube la energía al subir el volumen es la del tono.
        const pico = (f: number) => { const x = bandas(Float32Array.from({ length: HZ }, (_, i) => Math.sin((2 * Math.PI * f * i) / HZ) * (i < HZ / 2 ? 0 : 0.3))).datos; let m = 0; for (let b = 1; b < BANDAS; b++) if (x[80 * BANDAS + b] > x[80 * BANDAS + m]) m = b; return m; };
        expect(pico(3000)).toBeGreaterThan(pico(300) + 20);
        expect(bandas(new Float32Array(100)).cuadros).toBe(0);
    });

    test("corta en los silencios, donde cambia la voz y cada dos segundos", () => {
        const voz = new Float32Array(600), cambio = new Float32Array(600);
        voz.fill(1, 50, 100); voz.fill(1, 150, 350); cambio[80] = 1; cambio[153] = 1;
        expect(cortar(voz, cambio)).toEqual([
            { de: 50, a: 80, sigue: false }, { de: 80, a: 100, sigue: false }, { de: 150, a: 250, sigue: false }, { de: 250, a: 350, sigue: true },
        ]);
        expect(cortar(new Float32Array(100), new Float32Array(100))).toEqual([]);
    });

    test("separa dos y tres personas por su huella, en el orden en que hablan", () => {
        const v = voces(3), p = pedazos([[2, 2, 0.3], [2, 1.5, 0], [0, 2, 0.4], [2, 1, 0.3], [1, 2, 0.5], [1, 2, 0], [0, 1.8, 0.3]], v), t = repartir(p);
        expect(t.map((x) => x.quien)).toEqual([0, 1, 0, 2, 1]);
        expect(t[0]).toEqual({ quien: 0, inicio: 0.3, fin: 3.8 });
        expect(repartir(pedazos([[0, 2, 0], [1, 2, 0.3], [0, 2, 0.3], [1, 2, 0.3]], v)).map((x) => x.quien)).toEqual([0, 1, 0, 1]);
        expect(repartir([])).toEqual([]);
    });

    test("una sola persona no se parte en varias, y un ruido corto no cuenta como otra", () => {
        const v = voces(2, 9), solo: [number, number, number][] = Array.from({ length: 12 }, () => [0, 2, 0.5]);
        expect(new Set(repartir(pedazos(solo, v, 0.12)).map((x) => x.quien)).size).toBe(1);
        expect(new Set(repartir(pedazos([...solo, [1, 0.4, 0.5]], v, 0.12)).map((x) => x.quien)).size).toBe(1);
    });

    test("si se sabe cuántas personas hay, busca esas", () => {
        const v = voces(4, 5), p = pedazos([[0, 2, 0], [1, 2, 0.3], [2, 2, 0.3], [3, 2, 0.3], [0, 2, 0.3], [1, 2, 0.3], [2, 2, 0.3], [3, 2, 0.3]], v);
        for (const n of [1, 2, 3, 4]) expect(new Set(repartir(p, n).map((x) => x.quien)).size, String(n)).toBe(n);
        // Pedir más personas que pedazos no rompe nada.
        expect(new Set(repartir(p.slice(0, 2), 6).map((x) => x.quien)).size).toBeLessThanOrEqual(2);
    });

    test("escuchar: une las ventanas de 10 s, corta y pide una huella por pedazo", async () => {
        // Un «modelo» que oye la voz 1 donde la onda es positiva y la 2 donde es negativa.
        const audio = new Float32Array(HZ * 14); audio.fill(0.2, HZ, HZ * 4); audio.fill(-0.2, HZ * 4, HZ * 7); audio.fill(0.2, HZ * 11, HZ * 13);
        const m: Modelos = {
            segmentar: async (x) => { const F = 589, l = new Float32Array(F * 7); for (let f = 0; f < F; f++) { const s = x[Math.floor(((f + 0.5) / F) * x.length)]; l[f * 7 + (s > 0 ? 1 : s < 0 ? 2 : 0)] = 1; } return l; },
            huella: async (_, cuadros) => Float32Array.from([1, cuadros > 0 ? 0 : 1]),
        };
        const avances: number[] = [], p = await escuchar(audio, m, (x) => avances.push(x));
        expect(p.map((x) => [Math.round(x.de / 5) / 10, Math.round(x.a / 5) / 10])).toEqual([[1, 2.5], [2.5, 4], [4, 5.5], [5.5, 7], [11, 13]].map((q) => q.map((n) => expect.closeTo(n, 1))));
        expect(avances.at(-1)).toBe(1);
        expect(avances).toEqual([...avances].sort((a, b) => a - b));
    });

    test("cada palabra queda con quien la dijo, y el cambio se corre al final de la frase más cercana", () => {
        const w = palabras("¿Cómo te fue? Bien, gracias. Me alegro mucho.");
        expect(deQuien(w, [{ inicio: 0, fin: 1.2, quien: 0 }, { inicio: 1.2, fin: 2, quien: 1 }, { inicio: 2, fin: 4, quien: 0 }])).toEqual([0, 0, 0, 1, 1, 0, 0, 0]);
        // El tramo de la otra persona partió una palabra tarde y terminó una palabra tarde.
        expect(deQuien(w, [{ inicio: 0, fin: 1.6, quien: 0 }, { inicio: 1.6, fin: 2.4, quien: 1 }, { inicio: 2.4, fin: 4, quien: 0 }])).toEqual([0, 0, 0, 1, 1, 0, 0, 0]);
        // Sin tramo encima, la más cercana.
        expect(deQuien([{ texto: "ya", inicio: 5, fin: 5.2 }], [{ inicio: 0, fin: 1, quien: 0 }, { inicio: 6, fin: 7, quien: 1 }])).toEqual([1]);
    });

    test("los turnos juntan las palabras seguidas; el tiempo de cada persona sale de los tramos", () => {
        const w = palabras("Hola a todos. Hola. ¿Partimos?"), t = turnosDe(w, [0, 0, 0, 1, 0]);
        expect(t.map((x) => [x.quien, x.desde, x.hasta])).toEqual([[0, 0, 3], [1, 3, 4], [0, 4, 5]]);
        expect(cuantoHablo([{ inicio: 0, fin: 2, quien: 0 }, { inicio: 2, fin: 5, quien: 2 }, { inicio: 6, fin: 7, quien: 0 }])).toEqual([3, 0, 3]);
    });

    test("el texto y los subtítulos llevan el nombre de quien habla", () => {
        const w = palabras("Hola a todos. Hola."), q = [0, 0, 0, 1], nombres = ["Ana", "Persona 2"];
        expect(textoPorTurnos(w, turnosDe(w, q), nombres)).toBe("Ana (0:00)\nHola a todos.\n\nPersona 2 (0:01)\nHola.\n");
        expect(srt(w, { quien: q, nombres })).toContain("Ana: Hola a todos.\n");
        expect(srt(w, { quien: q, nombres })).toContain("Persona 2: Hola.\n");
        // Sin punto entremedio, el cambio de persona igual corta el subtítulo.
        expect(srt(palabras("sí claro no"), { quien: [0, 0, 1], nombres }).split("\n\n")).toHaveLength(2);
    });
});

test.describe("transcribir por trozos", () => {
    test("un audio corto va entero; uno largo se corta en el silencio, sin perder ni repetir nada", () => {
        expect(trozos(new Float32Array(HZ * 20), HZ)).toEqual([[0, HZ * 20]]);
        const x = new Float32Array(HZ * 70).fill(0.3); x.fill(0, HZ * 24, HZ * 24.4); x.fill(0, HZ * 46, HZ * 46.4);
        const t = trozos(x, HZ);
        expect(t[0][0]).toBe(0);
        expect(t.at(-1)![1]).toBe(x.length);
        for (let i = 1; i < t.length; i++) expect(t[i][0]).toBe(t[i - 1][1]);
        for (const [a, b] of t) expect((b - a) / HZ).toBeLessThanOrEqual(28);
        expect(t[0][1] / HZ).toBeGreaterThan(24); expect(t[0][1] / HZ).toBeLessThan(24.4);
        expect(t[1][1] / HZ).toBeGreaterThan(46); expect(t[1][1] / HZ).toBeLessThan(46.4);
    });

    test("medir el tono de un cuarto de hora no congela la página", () => {
        const x = Float32Array.from({ length: HZ * 900 }, (_, i) => 0.3 * Math.sin((2 * Math.PI * 200 * i) / HZ)), antes = performance.now(), r = analizar([], x, HZ);
        expect(Math.abs(r.tono!.medianaHz - 200)).toBeLessThan(4);
        expect(performance.now() - antes).toBeLessThan(1500); // Unos 150 ms; con la búsqueda completa eran 7.500.
    });
});
