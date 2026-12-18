import { expect, test } from "@playwright/test";
import { archivoMidi, cuadroATiempo, tempo, desenvolver, monofonica, MUESTRAS, nombreNota, notasDe, tonalidad, unirSinPausa, ventanas, type Nota } from "../../src/modules/ia/tararea/notas";

/** Tararea: la parte sin modelo (ventanas, notas desde las activaciones de basic-pitch, solfeo, tonalidad y MIDI). */
const F = 88;
const matriz = (n: number) => new Float32Array(n * F);
const pintar = (m: Float32Array, desde: number, hasta: number, midi: number, v: number) => { for (let i = desde; i < hasta; i++) m[i * F + midi - 21] = v; };

test.describe("tararea: notas", () => {
    test("ventanas de 43 844 muestras con medio traslape de ceros al inicio", () => {
        const audio = new Float32Array(22050 * 3).fill(0.5);
        const vs = ventanas(audio);
        expect(MUESTRAS).toBe(43844);
        expect(vs).toHaveLength(2);
        expect(vs.every((v) => v.length === MUESTRAS)).toBe(true);
        expect(vs[0][3839]).toBe(0);
        expect(vs[0][3840]).toBe(0.5);
        // La segunda empieza un salto (43 844 − 30 × 256) más allá y se completa con ceros.
        expect(vs[1][0]).toBe(0.5);
        expect(vs[1][MUESTRAS - 1]).toBe(0);
    });

    test("desenvolver quita 15 cuadros por lado de cada ventana y recorta al largo del audio", () => {
        const salidas = [0, 1, 2].map((k) => new Float32Array(172 * F).fill(k));
        const largo = 22050 * 4;
        const m = desenvolver(salidas, largo);
        expect(m.length / F).toBe(Math.floor(largo * 86 / 22050));
        expect(m[0]).toBe(0);
        expect(m[141 * F]).toBe(0);
        expect(m[142 * F]).toBe(1);
    });

    test("una nota con su inicio sale con su altura; un destello corto no", () => {
        const n = 200, c = matriz(n), o = matriz(n);
        pintar(c, 10, 60, 60, 0.8);
        o[10 * F + 60 - 21] = 0.9;
        pintar(c, 120, 125, 67, 0.8);
        o[120 * F + 67 - 21] = 0.9;
        const ns = notasDe(c, o, n);
        expect(ns).toHaveLength(1);
        expect(ns[0]).toMatchObject({ midi: 60 });
        expect(ns[0].inicio).toBe(10);
        expect(ns[0].fin).toBeGreaterThanOrEqual(58);
        expect(ns[0].fin).toBeLessThanOrEqual(60);
        expect(ns[0].fuerza).toBeCloseTo(0.8, 5);
    });

    test("sin inicio marcado, la energía que queda también da una nota (el truco de Melodia)", () => {
        const n = 200, c = matriz(n), o = matriz(n);
        pintar(c, 40, 100, 64, 0.7);
        const ns = notasDe(c, o, n);
        expect(ns.map((x) => x.midi)).toEqual([64]);
        expect(ns[0].inicio).toBeGreaterThanOrEqual(39);
        expect(ns[0].inicio).toBeLessThanOrEqual(41);
    });

    test("fuera del registro de la voz (bajo Do2 o sobre Do6) no se toma", () => {
        const n = 200, c = matriz(n), o = matriz(n);
        pintar(c, 10, 80, 30, 0.9);
        pintar(c, 10, 80, 100, 0.9);
        expect(notasDe(c, o, n)).toEqual([]);
    });

    test("los tiempos siguen la corrección de basic-pitch entre ventanas", () => {
        expect(cuadroATiempo(0)).toBe(0);
        expect(cuadroATiempo(86)).toBeCloseTo(86 * 256 / 22050, 6);
        const desfase = (256 / 22050) * (172 - 43844 / 256) + 0.0018;
        expect(cuadroATiempo(172)).toBeCloseTo(172 * 256 / 22050 - desfase, 6);
    });

    test("monofónica: una voz canta una nota a la vez", () => {
        const ns: Nota[] = [
            { inicio: 0, fin: 1, midi: 60, fuerza: 0.6 },
            { inicio: 0.8, fin: 1.6, midi: 62, fuerza: 0.7 },
            { inicio: 0.9, fin: 1.2, midi: 74, fuerza: 0.3 },
            { inicio: 2, fin: 2.03, midi: 64, fuerza: 0.9 },
        ];
        expect(monofonica(ns)).toEqual([
            { inicio: 0, fin: 0.8, midi: 60, fuerza: 0.6 },
            { inicio: 0.8, fin: 1.6, midi: 62, fuerza: 0.7 },
        ]);
    });

    test("monofónica: tres notas encimadas no dejan dos sonando a la vez", () => {
        const ns: Nota[] = [
            { inicio: 0, fin: 2, midi: 60, fuerza: 0.9 },
            { inicio: 0.3, fin: 3, midi: 64, fuerza: 0.5 },
            { inicio: 0.6, fin: 1, midi: 67, fuerza: 0.8 },
        ];
        const m = monofonica(ns);
        for (let i = 0; i + 1 < m.length; i++) expect(m[i].fin).toBeLessThanOrEqual(m[i + 1].inicio);
        expect(m.every((x) => x.fin > x.inicio)).toBe(true);
        // Manda la más fuerte en cada tramo: Do hasta los 2 s y Mi después.
        expect(m.map((x) => [x.midi, x.inicio, x.fin])).toEqual([[60, 0, 2], [64, 2, 3]]);
    });

    test("dos notas iguales seguidas se unen si la voz no se cortó entre ellas", () => {
        const hz = 22050, audio = new Float32Array(hz * 2);
        // Un tono de 0 a 0,98 s, un silencio de 40 ms y otro tono hasta los 2 s.
        for (let i = 0; i < audio.length; i++) { const t = i / hz; audio[i] = t > 0.98 && t < 1.02 ? 0 : 0.3 * Math.sin(2 * Math.PI * 262 * t); }
        const ns: Nota[] = [
            { inicio: 0, fin: 0.5, midi: 60, fuerza: 0.8 },
            { inicio: 0.5, fin: 1, midi: 60, fuerza: 0.6 },
            { inicio: 1, fin: 1.6, midi: 60, fuerza: 0.7 },
            { inicio: 1.6, fin: 2, midi: 62, fuerza: 0.7 },
        ];
        const u = unirSinPausa(ns, audio, hz);
        expect(u.map((x) => [x.inicio, x.fin, x.midi])).toEqual([[0, 1, 60], [1, 1.6, 60], [1.6, 2, 62]]);
        expect(u[0].fuerza).toBeCloseTo(0.7, 5);
    });

    test("el tempo sale de la distancia típica entre inicios, entre 70 y 160 negras por minuto", () => {
        const cada = (paso: number, n = 9) => Array.from({ length: n }, (_, k) => ({ inicio: k * paso, fin: k * paso + paso * 0.9, midi: 60, fuerza: 1 }));
        expect(tempo(cada(0.5))).toBe(120);
        expect(tempo(cada(0.25))).toBe(120);
        expect(tempo(cada(0.42))).toBe(143);
        expect(tempo(cada(1))).toBe(120);
        expect(tempo(cada(0.5, 2))).toBeNull();
    });

    test("nombres en solfeo y tonalidad probable", () => {
        expect(nombreNota(60)).toBe("Do4");
        expect(nombreNota(61)).toBe("Do♯4");
        expect(nombreNota(69)).toBe("La4");
        expect(nombreNota(47)).toBe("Si2");
        const escala = [60, 62, 64, 65, 67, 69, 71, 72, 67, 64, 60].map((midi, k) => ({ inicio: k / 2, fin: k / 2 + 0.45, midi, fuerza: 0.8 }));
        expect(tonalidad(escala)?.nombre).toBe("Do mayor");
        const menor = [57, 59, 60, 62, 64, 65, 67, 69, 64, 60, 57].map((midi, k) => ({ inicio: k / 2, fin: k / 2 + 0.45, midi, fuerza: 0.8 }));
        expect(tonalidad(menor)?.nombre).toBe("La menor");
        expect(tonalidad([{ inicio: 0, fin: 0.3, midi: 60, fuerza: 1 }])).toBeNull();
    });

    test("el MIDI es un archivo estándar de una pista, con sus notas y su fin", () => {
        const b = archivoMidi([{ inicio: 0, fin: 0.5, midi: 60, fuerza: 0.8 }, { inicio: 0.5, fin: 1, midi: 64, fuerza: 0.5 }], 120);
        const txt = (i: number, n: number) => String.fromCharCode(...b.slice(i, i + n));
        expect(txt(0, 4)).toBe("MThd");
        expect([...b.slice(4, 14)]).toEqual([0, 0, 0, 6, 0, 0, 0, 1, 1, 0xe0]);
        expect(txt(14, 4)).toBe("MTrk");
        const largo = (b[18] << 24) | (b[19] << 16) | (b[20] << 8) | b[21];
        expect(largo).toBe(b.length - 22);
        expect([...b.slice(-3)]).toEqual([0xff, 0x2f, 0x00]);
        const s = [...b];
        expect(s.some((x, i) => x === 0x90 && s[i + 1] === 60 && s[i + 2] > 0)).toBe(true);
        expect(s.some((x, i) => x === 0x80 && s[i + 1] === 64)).toBe(true);
    });
});
