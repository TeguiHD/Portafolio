import { expect, test } from "@playwright/test";
import { caudales, correr, DT, IDS_ALARMA, mundoNuevo, nivel, paso, reconocer, type Falla, type IdAlarma, type Mundo } from "../../src/modules/investigacion/hmi/planta";
import { cicloPlc, PROGRAMA, validarPrograma, type Programa } from "../../src/modules/investigacion/hmi/plc";
import { armarEnsayos, CASOS, estimulo, evaluar, FORMATOS, practica, resumir, SECUENCIAS, type Respuesta } from "../../src/modules/investigacion/hmi/ensayo";

/** La planta, el PLC y el experimento, sin navegador. Los tiempos esperados salen de resolver las ecuaciones aparte. */
const nuevo = mundoNuevo;
/** Corre hasta la primera alarma: cuál y a los cuántos segundos. */
function primera(falla: Falla | null, volumen = 500, tope = 50): { alarma: IdAlarma | null; s: number } {
    let m = nuevo(volumen);
    while (m.t < tope - 1e-9) {
        m = paso(m, falla ? [falla] : []);
        const a = (Object.keys(m.alarmas) as IdAlarma[]).find((k) => m.alarmas[k].estado !== "normal");
        if (a) return { alarma: a, s: Math.round(m.t * 10) / 10 };
    }
    return { alarma: null, s: tope };
}

test.describe("la planta", () => {
    test("en equilibrio entra lo mismo que sale y el nivel no se mueve", () => {
        const m = correr(nuevo(), [], 60);
        expect(nivel(m.planta)).toBeCloseTo(50, 9);
        expect(caudales(m.planta)).toEqual({ entrada: 20, salida: 20 });
    });
    test("el agua se conserva: lo que entra menos lo que sale y se rebalsa es lo que queda", () => {
        for (const falla of ["entrada", "valvula", "perdida", "bomba"] as Falla[]) {
            let m: Mundo = nuevo();
            for (let i = 0; i < 900; i++) {
                m = paso(m, [falla]);
                expect(m.planta.volumen).toBeGreaterThanOrEqual(0);
                expect(m.planta.volumen).toBeLessThanOrEqual(1000);
            }
            expect(m.planta.volumen, falla).toBeCloseTo(500 + m.balance.entro - m.balance.salio - m.planta.rebalse, 6);
        }
    });
    test("lleno rebalsa y vacío no baja de cero", () => {
        expect(correr(nuevo(), ["entrada", "valvula"], 120).planta.rebalse).toBeGreaterThan(100);
        expect(correr(nuevo(), ["perdida", "bomba"], 120).planta.volumen).toBe(0);
    });
    test("la válvula demora un segundo en hacer todo su recorrido", () => {
        let m = { ...nuevo(), ordenes: { bomba: true, valvula: false } };
        for (let i = 0; i < 9; i++) m = paso(m, []);
        expect(m.planta.apertura).toBeGreaterThan(0.05);
        expect(paso(m, []).planta.apertura).toBeCloseTo(0, 9);
    });
});

test.describe("las alarmas", () => {
    for (const [falla, alarma, s] of [[null, null, 50], ["bomba", "falla-bomba", 0.5], ["valvula", "falla-valvula", 1.6], ["entrada", "nivel-alto", 5.3], ["perdida", "nivel-bajo", 5.3]] as const) {
        test(`${falla ?? "sin falla"}: ${alarma ?? "ninguna"} a los ${s} s`, () => expect(primera(falla)).toEqual({ alarma, s }));
    }
    test("reconocer no arregla nada: la alarma sigue hasta que el nivel vuelve, con su banda", () => {
        let m = correr(nuevo(), ["entrada"], 6);
        expect(m.alarmas["nivel-alto"].estado).toBe("activa");
        m = reconocer(m, "nivel-alto");
        expect(m.alarmas["nivel-alto"].estado).toBe("reconocida");
        m = { ...m, planta: { ...m.planta, volumen: 635 } };
        expect(paso(m, []).alarmas["nivel-alto"].estado, "a 63,5 % todavía no vuelve").toBe("reconocida");
        m = { ...m, planta: { ...m.planta, volumen: 615 } };
        expect(paso(m, []).alarmas["nivel-alto"].estado).toBe("normal");
    });
    test("si vuelve sola sin que nadie la reconozca, queda pendiente", () => {
        let m = correr(nuevo(), ["entrada"], 6);
        m = paso({ ...m, planta: { ...m.planta, volumen: 600 } }, []);
        expect(m.alarmas["nivel-alto"].estado).toBe("pendiente");
        expect(reconocer(m, "nivel-alto").alarmas["nivel-alto"].estado).toBe("normal");
    });
    test("con el sensor fijo, el nivel que se lee no sigue al agua", () => {
        const m = correr(nuevo(), ["entrada", "sensor"], 8);
        expect(nivel(m.planta)).toBeGreaterThan(65);
        expect(m.planta.lectura).toBeCloseTo(50, 6);
        expect(m.alarmas["nivel-alto"].estado).toBe("normal");
    });
});

test.describe("el PLC", () => {
    const leer = (n: number, auto = true) => ({ nivel: n, auto });
    test("la bomba arranca bajo 45 %, se mantiene y para en 80 %", () => {
        let mem = cicloPlc(PROGRAMA, leer(60), {}, DT);
        expect(mem.Bomba).toBe(false);
        mem = cicloPlc(PROGRAMA, leer(44), mem, DT); expect(mem.Bomba).toBe(true);
        mem = cicloPlc(PROGRAMA, leer(70), mem, DT); expect(mem.Bomba, "se mantiene").toBe(true);
        mem = cicloPlc(PROGRAMA, leer(80), mem, DT); expect(mem.Bomba).toBe(false);
        mem = cicloPlc(PROGRAMA, leer(70), mem, DT); expect(mem.Bomba, "no vuelve sola").toBe(false);
    });
    test("sin automático no hay órdenes; bajo 20 % se cierra la válvula", () => {
        expect(cicloPlc(PROGRAMA, leer(30, false), { Bomba: true }, DT)).toMatchObject({ Bomba: false, Valvula: false });
        expect(cicloPlc(PROGRAMA, leer(19), {}, DT).Valvula).toBe(false);
        expect(cicloPlc(PROGRAMA, leer(21), {}, DT).Valvula).toBe(true);
    });
    test("los peldaños se evalúan en orden: una bobina ya se ve en los siguientes", () => {
        const p: Programa = { arranque: 45, parada: 80, peldanos: [
            { bobina: "M1", ramas: [[{ de: "Bajo" }]] }, { bobina: "M2", ramas: [[{ de: "M1" }]] },
        ] };
        expect(cicloPlc(p, leer(40), {}, DT)).toMatchObject({ M1: true, M2: true });
        expect(cicloPlc({ ...p, peldanos: [...p.peldanos].reverse() }, leer(40), {}, DT), "al revés, M2 llega un ciclo tarde").toMatchObject({ M1: true, M2: false });
    });
    test("un retardo a la conexión espera su tiempo y se reinicia si se corta", () => {
        const p: Programa = { arranque: 45, parada: 80, peldanos: [{ bobina: "M1", ramas: [[{ de: "Bajo" }]], retardo: 0.5 }] };
        let mem = {};
        for (let i = 0; i < 4; i++) mem = cicloPlc(p, leer(40), mem, DT);
        expect(mem).toMatchObject({ M1: false });
        expect(cicloPlc(p, leer(40), mem, DT)).toMatchObject({ M1: true });
        expect(cicloPlc(p, leer(40), cicloPlc(p, leer(60), mem, DT), DT)).toMatchObject({ M1: false });
    });
    test("un programa guardado se valida antes de usarlo", () => {
        expect(validarPrograma(PROGRAMA)).toBe(true);
        for (const malo of [null, {}, { ...PROGRAMA, arranque: 500 }, { ...PROGRAMA, peldanos: [{ bobina: "Otra", ramas: [] }] }, { ...PROGRAMA, peldanos: Array(13).fill(PROGRAMA.peldanos[0]) }]) expect(validarPrograma(malo)).toBe(false);
    });
});

test.describe("el experimento", () => {
    test("cada caso muestra la alarma que dice, y los normales ninguna", () => {
        expect(CASOS).toHaveLength(48);
        for (const c of CASOS) expect(primera(c.falla, c.volumen).alarma, `${c.falla} desde ${c.volumen} L`).toBe(c.alarma);
    });
    for (const formato of Object.keys(FORMATOS) as (keyof typeof FORMATOS)[]) test(`${formato}: cada pantalla recibe lo mismo, en orden alternado y mezclado`, () => {
        for (let s = 0; s < 40; s++) {
            const { bloques, secuencia } = armarEnsayos(formato, s), todos = bloques.flat();
            expect(todos).toHaveLength(FORMATOS[formato].bloques * 12);
            expect(SECUENCIAS[formato]).toContainEqual(secuencia);
            expect(bloques.map((b) => b[0].pantalla)).toEqual(secuencia);
            for (const pantalla of ["A", "B"]) {
                const mias = todos.filter((e) => e.pantalla === pantalla);
                expect(mias.filter((e) => e.alarma === null)).toHaveLength(todos.length / 6);
                for (const a of ["nivel-alto", "nivel-bajo", "falla-bomba", "falla-valvula"]) expect(mias.filter((e) => e.alarma === a)).toHaveLength(todos.length / 12);
            }
            for (const b of bloques) for (let i = 2; i < b.length; i++) expect(b[i].alarma === b[i - 1].alarma && b[i].alarma === b[i - 2].alarma, `semilla ${s}: tres iguales seguidas`).toBe(false);
            expect(new Set(todos.map((e) => `${e.falla}:${e.volumen}`)).size, "no se repite ningún caso").toBe(todos.length);
            for (const e of todos) { expect(e.espera).toBeGreaterThanOrEqual(800); expect(e.espera).toBeLessThanOrEqual(1600); }
        }
        expect(armarEnsayos(formato, 7)).toEqual(armarEnsayos(formato, 7));
        expect(new Set(Array.from({ length: 40 }, (_, s) => armarEnsayos(formato, s).secuencia.join(""))).size).toBe(SECUENCIAS[formato].length);
    });
    test("la práctica muestra las cuatro alarmas y dos normales, con las dos pantallas", () => {
        const p = practica(5);
        expect(p.map((e) => e.alarma).sort()).toEqual(["falla-bomba", "falla-valvula", "nivel-alto", "nivel-bajo", null, null]);
        expect(p.map((e) => e.pantalla)).toEqual(["A", "B", "A", "B", "A", "B"]);
    });
    test("lo que se muestra es el instante en que aparece la alarma, y ninguna otra", () => {
        for (const c of CASOS) {
            const m = estimulo(c), vistas = IDS_ALARMA.filter((id) => m.alarmas[id].estado !== "normal");
            expect(vistas).toEqual(c.alarma ? [c.alarma] : []);
        }
    });
    test("un acierto vale su tiempo; equivocarse u omitir, cuatro segundos", () => {
        const e = armarEnsayos("corto", 1).bloques.flat(), con = e.find((x) => x.alarma === "nivel-alto")!, sin = e.find((x) => x.alarma === null)!;
        expect(evaluar(con, { ms: 900, elige: "nivel-alto" })).toEqual({ tipo: "acierto", penalizado: 900 });
        expect(evaluar(con, { ms: 900, elige: "nivel-bajo" })).toEqual({ tipo: "confusion", penalizado: 4000 });
        expect(evaluar(con, { ms: null, elige: null })).toEqual({ tipo: "omision", penalizado: 4000 });
        expect(evaluar(sin, { ms: null, elige: null })).toEqual({ tipo: "rechazo", penalizado: null });
        expect(evaluar(sin, { ms: 700, elige: "nivel-alto" })).toEqual({ tipo: "falsa", penalizado: null });
    });
    test("el resumen compara las dos pantallas y dice cuánta duda hay", () => {
        const e = armarEnsayos("completo", 3).bloques.flat();
        const r = (a: number, b: number): Respuesta[] => e.map((x, i) => (x.alarma ? { ms: (x.pantalla === "A" ? a : b) + (i % 7) * 20, elige: x.alarma } : { ms: null, elige: null }));
        const igual = resumir(e, r(1000, 1000)), mejor = resumir(e, r(1600, 1000));
        expect(mejor.A.aciertos).toBe(1);
        expect(mejor.diferencia).toBeGreaterThan(540);
        expect(mejor.intervalo[0]).toBeGreaterThan(0);
        expect(mejor.lectura).toBe("B");
        expect(igual.intervalo[0]).toBeLessThan(0);
        expect(igual.intervalo[1]).toBeGreaterThan(0);
        expect(igual.lectura).toBe("sin-diferencia");
        expect(resumir(e, r(1600, 1000)), "el remuestreo usa una semilla fija").toEqual(mejor);
    });
});
