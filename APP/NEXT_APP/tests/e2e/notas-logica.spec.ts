import { expect, test } from "@playwright/test";
import { calcularRamo, cortar, ESCALA, leerGuardado, LIMITES, necesaria, notaDe, notaEscrita, problemaDeEscala, puntajePara, tabla, type Escala, type Evaluacion, type Ramo } from "../../src/lib/tools/notas";

/** Notas chilenas (src/lib/tools/notas.ts): la escala y lo que falta para pasar un ramo. */
const e = (x: Partial<Escala> = {}): Escala => ({ ...ESCALA, ...x });
const ev = (nota: number | null, peso: number | null, i = 0): Evaluacion => ({ id: `e${i}`, nombre: "", nota, peso });
const ramo = (evs: Evaluacion[], iguales = false) => { const r = calcularRamo(evs, iguales); if ("problema" in r) throw new Error(r.problema); return r as Ramo; };

test("con 30 puntos y 60 %: 0 es un 1,0, 18 es un 4,0, 21 un 4,8 y 30 un 7,0", () => {
    expect([0, 9, 17, 18, 21, 24, 30].map((p) => notaDe(p, e()))).toEqual([1, 2.5, 3.8, 4, 4.8, 5.5, 7]);
    expect(notaDe(-3, e())).toBe(1); expect(notaDe(99, e())).toBe(7);
    // El 70 % del puntaje, con cualquier máximo.
    for (const m of [10, 30, 45, 100]) { expect(notaDe(m * 0.7, e({ maximo: m }))).toBe(4.8); expect(notaDe(m * 0.7, e({ maximo: m, exigencia: 50 }))).toBe(5.2); expect(notaDe(m * 0.7, e({ maximo: m, exigencia: 70 }))).toBe(4); }
});

test("en cientos de escalas: los tres puntos fijos calzan y la nota nunca baja al subir el puntaje", () => {
    for (let maximo = 5; maximo <= 120; maximo += 5) for (const exigencia of [1, 33.3, 50, 55, 60, 70, 80, 99]) for (const corte of ["aproximar", "truncar"] as const) {
        const x = e({ maximo, exigencia, corte }), f = tabla(x, 1); expect(f[0]!.nota).toBe(1); expect(f.at(-1)).toEqual({ puntaje: maximo, nota: 7 });
        expect(notaDe((maximo * exigencia) / 100, x), `${maximo} al ${exigencia} %, ${corte}`).toBe(4);
        for (let i = 1; i < f.length; i++) expect(f[i]!.nota).toBeGreaterThanOrEqual(f[i - 1]!.nota);
    }
});

test("aproximar o cortar: 3,95 es 4,0 o 3,9, sin el error de los decimales del computador", () => {
    expect(cortar(3.95, "aproximar")).toBe(4); expect(cortar(3.95, "truncar")).toBe(3.9); expect(cortar(3.949, "aproximar")).toBe(3.9); expect(cortar(4, "truncar")).toBe(4);
    for (let d = 10; d <= 70; d++) { expect(cortar(d / 10, "aproximar")).toBe(d / 10); expect(cortar(d / 10, "truncar")).toBe(d / 10); expect(cortar(d / 10 + 0.05, "aproximar")).toBe((d + 1) / 10); }
});

test("la tabla: con medios puntos, sin pasarse de filas y siempre hasta el máximo", () => {
    const f = tabla(e({ maximo: 12.5 }), 1); expect(f.map((x) => x.puntaje).slice(-2)).toEqual([12, 12.5]); expect(f.at(-1)!.nota).toBe(7);
    expect(tabla(e(), 0.5)).toHaveLength(61); expect(tabla(e({ maximo: 500 }), 0.1).length).toBeLessThanOrEqual(LIMITES.filas + 1);
    expect(puntajePara(4, tabla(e(), 1))).toBe(18); expect(puntajePara(4, tabla(e({ maximo: 45, corte: "aproximar" }), 1))).toBe(27); expect(puntajePara(7.1, tabla(e(), 1))).toBeNull();
});

test("avisa las escalas que no se pueden calcular", () => {
    expect(problemaDeEscala(e())).toBeNull();
    for (const mala of [{ maximo: 0 }, { maximo: 501 }, { maximo: Number.NaN }, { exigencia: 0 }, { exigencia: 100 }, { aprobacion: 7 }, { aprobacion: 1 }, { minima: 5 }]) expect(problemaDeEscala(e(mala)), JSON.stringify(mala)).toBeTruthy();
});

test("el ramo: lo que llevas, lo que falta y la nota justa para la meta", () => {
    const r = ramo([ev(5.2, 25), ev(3.8, 25), ev(6.1, 20), ev(null, 30)]);
    expect(r.parcial).toBeCloseTo((5.2 * 25 + 3.8 * 25 + 6.1 * 20) / 70, 9); expect(r.falta).toBeCloseTo(0.3, 9); expect(r.final).toBeNull();
    // 3,47 ya está ganado: con un 1,6 en el examen queda 3,95, que se aproxima a 4,0.
    expect(necesaria(r, 4, e())).toBe(1.6); expect(necesaria(r, 4, e({ corte: "truncar" }))).toBe(1.8); expect(necesaria(r, 7, e())).toBeNull(); expect(necesaria(r, 3, e())).toBe(1);
    const listo = ramo([ev(5.2, 40), ev(3.8, 60)]); expect(listo.final).toBeCloseTo(4.36, 9); expect(cortar(listo.final!, "aproximar")).toBe(4.4); expect(listo.falta).toBe(0);
});

test("la nota pedida alcanza la meta y una décima menos no", () => {
    let azar = 7; const al = (n: number) => { azar = (azar * 48271) % 2147483647; return azar % n; };
    for (let k = 0; k < 400; k++) {
        const pesos = [10 + al(20), 10 + al(20), 10 + al(20)], corte = al(2) ? "aproximar" as const : "truncar" as const, r = ramo([...pesos.map((p, i) => ev((10 + al(61)) / 10, p, i)), ev(null, 100 - pesos.reduce((s, p) => s + p, 0))]), meta = (40 + al(31)) / 10, n = necesaria(r, meta, { minima: 1, maxima: 7, corte });
        if (n === null) expect(cortar(r.con(7), corte)).toBeLessThan(meta); else { expect(cortar(r.con(n), corte)).toBeGreaterThanOrEqual(meta); if (n > 1) expect(cortar(r.con((n * 10 - 1) / 10), corte)).toBeLessThan(meta); }
    }
});

test("ponderaciones: si faltan, el resto queda pendiente; si se pasan, avisa; iguales no las usa", () => {
    expect(ramo([ev(5, 30), ev(6, 30)]).falta).toBeCloseTo(0.4, 9); expect(calcularRamo([ev(5, 60), ev(6, 50)], false)).toEqual({ problema: "Las ponderaciones suman 110 %: tienen que llegar a 100 %." });
    expect(ramo([ev(5, null), ev(6, 0), ev(null, null)], true).falta).toBeCloseTo(1 / 3, 9); expect(ramo([ev(5, 33.3), ev(6, 33.3), ev(4, 33.4)]).final).not.toBeNull();
    for (const x of [calcularRamo([], true), calcularRamo([ev(5, null)], false)]) expect("problema" in x).toBe(true);
});

test("55 es un 5,5 y lo guardado en el equipo se revisa antes de usarlo", () => {
    expect([55, 70, 5, 7, 71, null].map((n) => notaEscrita(n, 7))).toEqual([5.5, 7, 5, 7, 71, null]);
    const bueno = { evaluaciones: [ev(5.5, 40)], iguales: false, meta: 4 }; expect(leerGuardado(JSON.stringify(bueno))).toEqual(bueno);
    for (const malo of [null, "", "{", "[]", JSON.stringify({ ...bueno, evaluaciones: [] }), JSON.stringify({ ...bueno, meta: "4" }), JSON.stringify({ ...bueno, evaluaciones: [{ ...ev(5, 40), id: "x\"" }] }), JSON.stringify({ ...bueno, evaluaciones: [ev(500, 40)] }), JSON.stringify({ ...bueno, evaluaciones: Array(31).fill(ev(5, 1)) })]) expect(leerGuardado(malo), String(malo).slice(0, 60)).toBeNull();
});
