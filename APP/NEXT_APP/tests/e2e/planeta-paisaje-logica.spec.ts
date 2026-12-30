import { expect, test } from "@playwright/test";
import { casillas, cuadroDe, esquinaDe, LADO, lee, limpia, PASO, PESA, segura, teselasDe, type Celda, type Tesela } from "../../src/modules/planeta/paisaje/celdas";
import { contornos, curva } from "../../src/modules/planeta/paisaje/contorno";
import { miradoEn } from "../../src/modules/planeta/paisaje/marcas";
import { anios, cercanos, cuando, dice, manchas, marcados, RADIO_KM } from "../../src/modules/planeta/paisaje/resumen";
import { csvDePaisaje, DATOS, lee as leeCsv, PLANILLA } from "../../src/modules/planeta/lector/csv";
import { aUtm, deUtm } from "../../src/modules/planeta/utm";

const metros = (a: [number, number], b: [number, number]) => Math.hypot((a[0] - b[0]) * 110_900, (a[1] - b[1]) * 111_320 * Math.cos((a[0] * Math.PI) / 180));
const PLANO = LADO * LADO;
/** Un archivo sin cambios, y cómo marcarle celdas. */
const vacia = (): Tesela => new Uint8Array(PESA);
function marca(t: Tesela, i: number, { anio = 2020, seguro = 95, antes = 0, ahora = 6, clase = 1 } = {}) { t[i] = (clase << 4) | (anio - 2017); t[PLANO + i] = seguro; t[2 * PLANO + i] = (antes << 4) | ahora; }
const celda = (f: number, c: number, x: Partial<Celda> = {}): Celda => ({ f, c, anio: 2020, seguro: 0.95, campo: false, ciudad: false, ...x });
const fondo = (radio = 6): Celda[] => { const l: Celda[] = []; for (let f = -radio; f <= radio; f++) for (let c = -radio; c <= radio; c++) l.push(celda(f, c, { anio: 0, seguro: 0 })); return l; };
const con = (l: Celda[]): Celda[] => { const m = new Map(l.map((q) => [`${q.f},${q.c}`, q])); return fondo().map((q) => m.get(`${q.f},${q.c}`) ?? q); };

test.describe("paisaje: dónde queda cada celda", () => {
    test("UTM: de ida y vuelta queda en el mismo punto", () => {
        for (const [la, lo, h] of [[-18.5, -70.3, 19], [-33.45, -70.67, 19], [-41.47, -72.94, 18], [-53.16, -70.92, 19]] as const) {
            const p = aUtm(la, lo, h, true), g = deUtm(p.x, p.y, h, true);
            expect(metros([la, lo], [g.lat, g.lon])).toBeLessThan(0.01);
        }
    });

    test("el cuadro son 169 celdas y el punto cae en la del centro", () => {
        for (const [la, lo] of [[-33.45, -70.67], [-23.65, -70.4], [-38.74, -72.59], [-53.16, -70.92]] as const) {
            const Q = cuadroDe(la, lo), l = casillas(Q), p = aUtm(la, lo, Q.huso, true);
            expect(l).toHaveLength(169);
            expect(l[84]).toMatchObject({ f: 0, c: 0 });
            expect(p.x - Q.x).toBeGreaterThanOrEqual(6 * PASO); expect(p.x - Q.x).toBeLessThan(7 * PASO);
            expect(Q.y - p.y).toBeGreaterThanOrEqual(6 * PASO); expect(Q.y - p.y).toBeLessThan(7 * PASO);
            for (const t of teselasDe(l)) expect(esquinaDe(t)).not.toBeNull();
        }
    });

    test("cerca del meridiano 72 se leen los dos husos", () => {
        const l = casillas(cuadroDe(-38.9, -72.0005)), husos = new Set(l.map((q) => q.tesela.slice(0, 2)));
        expect([...husos].sort()).toEqual(["18", "19"]);
        // Lejos del corte, uno solo.
        expect(new Set(casillas(cuadroDe(-38.9, -72.4)).map((q) => q.tesela.slice(0, 2)))).toEqual(new Set(["18"]));
    });

    test("un archivo que no existe es «sin dato» y nunca «no cambió»", () => {
        expect(lee(null, 0).anio).toBe(-1); expect(lee(undefined, 9).anio).toBe(-1);
        const t = vacia(); t[5] = 255; marca(t, 6, { anio: 2023, seguro: 75 });
        expect(lee(t, 5).anio).toBe(-1); expect(lee(t, 4).anio).toBe(0);
        expect(lee(t, 6)).toEqual({ anio: 2023, seguro: 0.75, campo: false, ciudad: false });
        marca(t, 7, { antes: 4, ahora: 4 }); expect(lee(t, 7).campo).toBe(true);
    });
});

test.describe("paisaje: qué se dice", () => {
    test("cambió: cuatro celdas pegadas y seguras", () => {
        const cuatro = [celda(0, 0), celda(0, 1), celda(1, 1), celda(2, 2)];
        expect(dice(con(cuatro)).cambio).toBe("si");
        expect(dice(con(cuatro.slice(0, 3))).cambio).toBe("no");
        // Cuatro celdas repartidas en dos manchas no son una.
        expect(dice(con([celda(0, 0), celda(0, 1), celda(5, 5), celda(5, 6)])).cambio).toBe("no");
        expect(manchas(con([...cuatro, celda(-5, -5), celda(-5, -4), celda(-4, -5), celda(-4, -4)]))).toHaveLength(2);
    });

    test("quizás: hay una mancha, pero no con la certeza con que se dibuja", () => {
        const cuatro = (...s: number[]) => con([celda(0, 0, { seguro: s[0]! }), celda(0, 1, { seguro: s[1]! }), celda(1, 1, { seguro: s[2]! }), celda(2, 2, { seguro: s[3]! })]);
        expect(dice(cuatro(0.9, 0.9, 0.9, 0.7))).toMatchObject({ cambio: "quizas", de: 2020, a: 2020 });
        expect(dice(cuatro(0.6, 0.6, 0.6, 0.6)).cambio).toBe("quizas");
        // La regla con que se examinó: la cuarta celda más segura tiene que llegar a 0,6.
        expect(dice(cuatro(0.9, 0.9, 0.9, 0.59)).cambio).toBe("no");
        // Las menos seguras unen lo que está separado, pero no cuentan entre las cuatro.
        expect(dice(con([celda(0, 0, { seguro: 0.7 }), celda(0, 1, { seguro: 0.7 }), celda(0, 2, { seguro: 0.3 }), celda(0, 3, { seguro: 0.7 }), celda(0, 4, { seguro: 0.7 })])).cambio).toBe("quizas");
    });

    test("en ciudad la duda no se dice, y un cambio seguro sí", () => {
        const cuatro = (x: Partial<Celda>) => con([celda(0, 0, x), celda(0, 1, x), celda(1, 0, x), celda(1, 1, x)]);
        expect(dice(cuatro({ seguro: 0.7 })).cambio).toBe("quizas"); expect(dice(cuatro({ seguro: 0.7, ciudad: true })).cambio).toBe("no"); expect(dice(cuatro({ seguro: 0.95, ciudad: true })).cambio).toBe("si");
    });

    test("los puntos sueltos no se dibujan, salvo que sigan en el archivo de al lado", () => {
        const t = vacia(), en = (f: number, c: number) => f * LADO + c, firme = (f: number, c: number) => segura(lee(t, en(f, c)));
        for (const [f, c] of [[10, 10], [10, 11], [11, 12], [40, 40], [40, 41], [41, 41], [42, 42], [0, 200], [300, LADO - 1]] as const) marca(t, en(f, c), { seguro: 95 });
        limpia(t);
        expect([firme(10, 10), firme(10, 11), firme(11, 12)]).toEqual([false, false, false]);
        expect([firme(40, 40), firme(40, 41), firme(41, 41), firme(42, 42)]).toEqual([true, true, true, true]);
        expect([firme(0, 200), firme(300, LADO - 1)]).toEqual([true, true]);
        // Dejan de dibujarse, pero siguen siendo una señal.
        expect(lee(t, en(10, 10))).toMatchObject({ anio: 2020 }); expect(lee(t, en(10, 10)).seguro).toBeGreaterThan(0.6);
    });

    test("dice los años del grueso, y uno solo cuando es uno", () => {
        const l = Array.from({ length: 20 }, (_, i) => celda(Math.floor(i / 5) - 2, (i % 5) - 2, { anio: i === 0 ? 2018 : i < 11 ? 2020 : 2022 }));
        expect(dice(con(l))).toMatchObject({ cambio: "si", de: 2020, a: 2022 });
        expect(cuando({ de: 2020, a: 2022 })).toBe("entre 2020 y 2022");
        expect(cuando({ de: 2021, a: 2021 })).toBe("cerca de 2021");
        expect([anios({ de: 2020, a: 2022 }), anios({ de: 2021, a: 2021 })]).toEqual(["2020 a 2022", "2021"]);
    });

    test("casi todo sin dato no es «sin cambio»", () => {
        const l = fondo().map((q, i) => ({ ...q, anio: i < 140 ? -1 : 0 }));
        expect(dice(l).cambio).toBeNull();
        expect(dice(fondo().map((q, i) => ({ ...q, anio: i < 90 ? -1 : 0 }))).cambio).toBe("no");
    });

    test("avisa donde lo marcado es campo de cultivo", () => {
        const l = [celda(0, 0), celda(0, 1), celda(1, 0), celda(1, 1)];
        expect(dice(con(l)).campo).toBe(false);
        expect(dice(con([{ ...l[0]!, campo: true }, ...l.slice(1)])).campo).toBe(true);
    });
});

test.describe("paisaje: lo que más cambió cerca", () => {
    const LA = -33.45, LO = -70.67, l = casillas(cuadroDe(LA, LO, 94)), por = new Map(l.map((q) => [`${q.f},${q.c}`, q])), abiertas = new Map<string, Tesela | null>(teselasDe(l).map((t) => [t, vacia()]));
    const bloque = (f: number, c: number, lado: number, x = {}) => { for (let a = 0; a < lado; a++) for (let b = 0; b < lado; b++) { const q = por.get(`${f + a},${c + b}`)!; marca(abiertas.get(q.tesela)!, q.i, x); } };
    test.beforeAll(() => {
        bloque(-60, -6, 13, { anio: 2019 }); // entera, 9 km al norte
        bloque(-6, 40, 9, { anio: 2022 }); // 81 celdas, al este
        bloque(30, -6, 13, { antes: 4, ahora: 4 }); // la más cercana, pero es un campo
        bloque(-2, -2, 5); // el mismo lugar que se está mirando
        bloque(40, 40, 3); // muy chica
    });
    test("ordena por cuánto cambió, sin campos, sin el mismo lugar y sin lo muy chico", () => {
        const s = cercanos(LA, LO, abiertas);
        expect(s.map((x) => x.hacia)).toEqual(["al norte", "al este"]);
        expect(s[0]).toMatchObject({ de: 2019, a: 2019 }); expect(s[0]!.km).toBeCloseTo(8.64, 0);
        // El punto que se entrega cae en la mancha.
        expect(metros([s[0]!.lat, s[0]!.lon], [LA + 8640 / 110_900, LO])).toBeLessThan(1500);
        for (const x of s) expect(x.lat).toBe(Math.round(x.lat * 100) / 100);
    });
    test("sin archivos no inventa nada", () => expect(cercanos(LA, LO, new Map())).toEqual([]));
});

test.describe("paisaje: el borde", () => {
    const de = (...filas: string[]) => contornos(filas[0]!.length, filas.length, (x, y) => filas[y]![x] === "#");
    test("una celda son cuatro esquinas, y un lado largo no agrega puntos", () => {
        expect(de("#")).toEqual([[[0, 0], [1, 0], [1, 1], [0, 1]]]);
        expect(de("###", "###")).toEqual([[[0, 0], [3, 0], [3, 2], [0, 2]]]);
    });
    test("dos que se tocan por la esquina son dos vueltas, y un hoyo es otra", () => {
        expect(de("#.", ".#")).toHaveLength(2); expect(de(".#", "#.")).toHaveLength(2);
        const v = de("###", "#.#", "###"); expect(v).toHaveLength(2); expect(v[1]).toHaveLength(4);
        const area = (p: [number, number][]) => p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]!; return s + (x * b - a * y) / 2; }, 0);
        expect(area(v[0]!)).toBe(9); expect(area(v[1]!)).toBe(-1);
    });
    test("la suma de las vueltas es la superficie, en formas al azar", () => {
        let s = 7; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
        for (let k = 0; k < 30; k++) {
            const g = Array.from({ length: 12 }, () => Array.from({ length: 12 }, () => azar() < 0.45)), v = contornos(12, 12, (x, y) => g[y]![x]!);
            const area = v.reduce((t, p) => t + p.reduce((u, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]!; return u + (x * b - a * y) / 2; }, 0), 0);
            expect(area).toBe(g.flat().filter(Boolean).length);
        }
    });
    test("la curva se cierra", () => expect(curva([[0, 0], [2, 0], [2, 2], [0, 2]], (x, y) => [x * 10, y * 10])).toBe("M10 0Q20 0 20 10Q20 20 10 20Q0 20 0 10Q0 0 10 0Z"));
});

test.describe("paisaje: el cuadro sobre la foto y el CSV", () => {
    test("el cuadro mide 2,08 km y contiene el punto, también si la foto viene del huso de al lado", () => {
        for (const [la, lo] of [[-33.45, -70.67], [-39.2, -72.001], [-39.2, -71.999]] as const) for (const huso of [18, 19]) {
            const p = aUtm(la, lo, huso, true), foto = { huso, x: Math.round(p.x / 10) * 10 - 2560, y: Math.round(p.y / 10) * 10 + 2560 }, e = miradoEn(foto, { lat: la, lon: lo });
            const lado = (i: number) => Math.hypot(e[(i + 1) % 4]![0] - e[i]![0], e[(i + 1) % 4]![1] - e[i]![1]);
            if (Math.abs(lo + 72) > 1 && huso === 18) continue;
            for (let i = 0; i < 4; i++) expect(lado(i)).toBeCloseTo(208, 0);
            // El punto queda en el centro de la foto (256, 256) y dentro del cuadro.
            for (let i = 0; i < 4; i++) { const [a, b] = [e[i]!, e[(i + 1) % 4]!]; expect((b[0] - a[0]) * (256 - a[1]) - (b[1] - a[1]) * (256 - a[0])).toBeGreaterThan(0); }
        }
    });

    test("el CSV trae cada celda marcada una vez, donde está, de la más cercana a la más lejana", () => {
        const la = -33.45, lo = -70.67, Q = cuadroDe(la, lo, 94), l = casillas(Q), abiertas = new Map(teselasDe(l).map((t) => [t, vacia()] as const));
        const pon = (f: number, c: number, seguro: number) => { const q = l.find((x) => x.f === f && x.c === c)!; marca(abiertas.get(q.tesela)!, q.i, { anio: 2021, seguro }); };
        for (const [f, c] of [[10, 0], [10, 1], [11, 0], [11, 1]] as const) pon(f, c, 91);
        pon(0, 0, 89); pon(94, 94, 95);
        const m = marcados(la, lo, abiertas); expect(m).toHaveLength(4);
        for (const q of m) { expect(q.anio).toBe(2021); expect(q.km).toBeCloseTo(metros([la, lo], [q.lat, q.lon]) / 1000, 0); expect(q.lat).toBeLessThan(la); }
        for (const f of [DATOS, PLANILLA]) {
            const t = leeCsv(csvDePaisaje(la, lo, RADIO_KM, m, "30-12-2026", f), f), i = t.findIndex((x) => x[0] === "latitud"), filas = t.slice(i + 1);
            expect(t[i]).toEqual(["latitud", "longitud", "anio", "certeza", "distancia_km"]); expect(filas).toHaveLength(4);
            const km = filas.map((x) => Number(x[4]!.replace(",", "."))); expect(km).toEqual([...km].sort((a, b) => a - b)); expect(filas[0]![3]).toBe(f.decimal === "," ? "0,91" : "0.91");
        }
        expect(csvDePaisaje(la, lo, RADIO_KM, m, "30-12-2026", DATOS)).toContain("The AlphaEarth Foundations Satellite Embedding dataset is produced by Google and Google DeepMind");
    });
});
