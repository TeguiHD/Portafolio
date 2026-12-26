import { expect, test } from "@playwright/test";
import { analizar, muletillas, pausas, srt, tonoDe, volumenDe, type Palabra } from "../../src/modules/ia/voz/analisis";

/** El análisis de «Voz»: lo que se mide de una transcripción con tiempos por palabra y del audio a 16 kHz. */
const HZ = 16_000;
const palabras = (lista: [string, number, number][]): Palabra[] => lista.map(([texto, inicio, fin]) => ({ texto, inicio, fin }));

/** Un tono puro (o que sube de una frecuencia a otra) de `s` segundos. */
function tono(s: number, desde: number, hasta = desde, amplitud = 0.3): Float32Array {
    const a = new Float32Array(Math.round(s * HZ));
    let fase = 0;
    for (let i = 0; i < a.length; i++) {
        const f = desde * (hasta / desde) ** (i / a.length);
        fase += (2 * Math.PI * f) / HZ;
        a[i] = amplitud * Math.sin(fase);
    }
    return a;
}

test.describe("voz: análisis", () => {
    test("las pausas son los silencios entre palabras de 0,6 s o más", () => {
        const p = palabras([["Hola", 0.2, 0.5], ["a", 0.55, 0.6], ["todos.", 1.4, 1.8], ["Bueno", 1.9, 2.2]]);
        expect(pausas(p)).toEqual([{ inicio: 0.6, fin: 1.4 }]);
        expect(pausas(p, 0.05)).toHaveLength(3);
    });

    test("cuenta muletillas claras y no confunde «este libro» ni «qué tipo de»", () => {
        const p = palabras([
            ["Eh,", 0, 0.2], ["este,", 0.3, 0.5], ["o", 0.6, 0.65], ["sea", 0.66, 0.8], ["cachai", 0.9, 1.2], ["este", 1.3, 1.5],
            ["libro", 1.55, 1.9], ["es", 2, 2.1], ["como", 2.2, 2.4], ["que", 2.45, 2.5], ["raro", 2.55, 2.9], ["po.", 3, 3.1],
            ["¿Qué", 3.5, 3.7], ["tipo", 3.75, 3.95], ["de", 4, 4.05], ["libro?", 4.1, 4.5], ["Mmm", 5, 5.4], ["este...", 5.5, 5.8],
        ]);
        expect(muletillas(p)).toEqual([
            { forma: "eh / mm", veces: 2 }, { forma: "este", veces: 2 }, { forma: "cachai", veces: 1 }, { forma: "como que", veces: 1 },
            { forma: "o sea", veces: 1 }, { forma: "po", veces: 1 },
        ]);
    });

    test("un tono de 200 Hz da 200 Hz de mediana y casi nada de rango; uno que sube una octava da unos 12 semitonos", () => {
        const plano = tonoDe(tono(2, 200), HZ)!;
        expect(Math.abs(plano.medianaHz - 200)).toBeLessThan(4);
        expect(plano.rangoSemitonos).toBeLessThan(0.5);
        const sube = tonoDe(tono(3, 150, 300), HZ)!;
        expect(sube.rangoSemitonos).toBeGreaterThan(8);
        expect(sube.rangoSemitonos).toBeLessThan(13);
    });

    test("de una voz grave a una aguda, con sus armónicos y algo de ruido, da la fundamental y no su octava", () => {
        let s = 7; const azar = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32 - 0.5;
        for (const f of [75, 98, 123, 171, 233, 310, 390]) {
            const voz = Float32Array.from({ length: HZ * 2 }, (_, i) => [0.12, 0.2, 0.14, 0.07, 0.04].reduce((v, a, k) => v + a * Math.sin((2 * Math.PI * f * (k + 1) * i) / HZ + k), 0.04 * azar()));
            expect(Math.abs(tonoDe(voz, HZ)!.medianaHz / f - 1), `${f} Hz`).toBeLessThan(0.01);
        }
    });

    test("sin voz no hay tono ni volumen", () => {
        expect(tonoDe(new Float32Array(HZ * 2), HZ)).toBeNull();
        expect(volumenDe(new Float32Array(HZ * 2), HZ)).toBeNull();
    });

    test("el volumen se mide en dBFS sobre los tramos con sonido", () => {
        const a = new Float32Array(HZ * 2);
        a.set(tono(1, 220, 220, 0.5), 0);
        const v = volumenDe(a, HZ)!;
        // Un seno de amplitud 0,5 tiene un RMS de 0,354: −9 dBFS.
        expect(Math.abs(v.medianaDb + 9)).toBeLessThan(0.6);
    });

    test("el resumen junta todo: duración, ritmo sobre el tiempo hablado, pausas y muletillas", () => {
        const lista: [string, number, number][] = [];
        // 60 palabras en 20 s de habla, con una pausa de 2 s en medio.
        for (let i = 0; i < 60; i++) {
            const t = i < 30 ? i / 3 : 12 + (i - 30) / 3;
            lista.push([i === 10 ? "eh" : "palabra", t, t + 0.25]);
        }
        const r = analizar(palabras(lista), tono(25, 180, 220), HZ);
        expect(r.duracion).toBeCloseTo(25, 1);
        expect(r.palabras).toBe(60);
        expect(r.pausas).toHaveLength(1);
        // El ritmo no cuenta las pausas largas: 60 palabras en ~19,9 s de habla.
        expect(r.ppm).toBeGreaterThan(170);
        expect(r.ppm).toBeLessThan(190);
        expect(r.muletillas).toEqual([{ forma: "eh / mm", veces: 1 }]);
        expect(r.tono).not.toBeNull();
    });

    test("los subtítulos SRT cortan en las pausas o cada pocas palabras, con tiempos hh:mm:ss,mmm", () => {
        const p = palabras([["Hola", 0, 0.4], ["a", 0.45, 0.5], ["todos.", 0.55, 1], ["Hoy", 2.5, 2.8], ["hablo", 2.85, 3.2]]);
        expect(srt(p)).toBe("1\n00:00:00,000 --> 00:00:01,000\nHola a todos.\n\n2\n00:00:02,500 --> 00:00:03,200\nHoy hablo\n");
    });
});
