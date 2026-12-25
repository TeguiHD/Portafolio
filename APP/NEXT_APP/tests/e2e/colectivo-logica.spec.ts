import { expect, test } from "@playwright/test";
import { LECCIONES } from "../../src/modules/juegos/colectivo/lecciones";
import { comoVan, contar, delDia, deshacer, generar, jugar, leToca, MODOS_COLECTIVO, nuevoNivel, opciones, puedeIr, resolver, resolverDesde, simular, turnosHechos, type ModoColectivo, type NivelColectivo, type Planes } from "../../src/modules/juegos/colectivo/motor";

/** Las reglas de «¿Me deja en la esquina?», sin navegador. */
const FLORERIA = 0, ESQUINA = 1, TALLER = 2, PLAZA = 3, OFICINA = 4, KIOSCO = 5, CONSULTORIO = 6, PASAJE = 7;
/** El ejemplo del diseño: tres turnos, dos lugares para combinar y exactamente dos soluciones, hechas a mano. */
const EJEMPLO: NivelColectivo = {
    turnos: 3,
    lugares: ["Florería", "Esquina", "Taller", "Plaza", "Oficina", "Kiosco", "Consultorio", "Pasaje"].map((nombre, i) => ({ nombre, x: i % 4, y: Math.floor(i / 4) })),
    recorridos: [[[FLORERIA, ESQUINA], [ESQUINA, TALLER], [FLORERIA, PLAZA], [PLAZA, TALLER]], [[OFICINA, KIOSCO], [KIOSCO, ESQUINA], [ESQUINA, CONSULTORIO], [OFICINA, PLAZA], [PLAZA, PASAJE], [PASAJE, CONSULTORIO]]],
    cierres: [{ a: PLAZA, b: PASAJE, turno: 2 }],
    inicios: [FLORERIA, OFICINA],
    pasajeros: [{ destino: CONSULTORIO, plazo: 3 }, { destino: TALLER, plazo: 3 }],
    paraderos: [ESQUINA, PLAZA],
};
const A = [FLORERIA, ESQUINA, ESQUINA, TALLER], B = [OFICINA, KIOSCO, ESQUINA, CONSULTORIO];

test.describe("las reglas", () => {
    test("en el ejemplo se encuentran en la esquina, se cambian y los dos llegan", () => {
        const s = simular(EJEMPLO, A, B);
        expect(s.map((x) => x.lleva)).toEqual([[0, 1], [0, 1], [1, 0], [null, null]]);
        expect(s.map((x) => x.cambio)).toEqual([false, false, true, false]);
        expect(s[3]).toMatchObject({ llegadas: [3, 3], gana: true });
    });
    test("el ejemplo tiene exactamente dos soluciones", () => {
        expect(contar(EJEMPLO)).toBe(2);
        const r = resolver(EJEMPLO)!;
        expect(simular(EJEMPLO, ...r).at(-1)!.gana).toBe(true);
    });
    test("desde lo ya planificado se busca cómo seguir, o se sabe que no se llega", () => {
        expect(resolverDesde(EJEMPLO, [FLORERIA, ESQUINA], [])).toEqual([A, B]);
        expect(resolverDesde(EJEMPLO, [FLORERIA, ESQUINA, ESQUINA], [OFICINA, KIOSCO])![1]).toEqual(B);
        expect(resolverDesde(EJEMPLO, [FLORERIA, ESQUINA, TALLER], [OFICINA, KIOSCO])).toBeNull();
    });
    test("estar en el mismo paradero en turnos distintos no los cambia", () => {
        const s = simular(EJEMPLO, [FLORERIA, ESQUINA, TALLER, TALLER], B);
        expect(s.some((x) => x.cambio)).toBe(false);
        expect(s.at(-1)!.gana).toBe(false);
    });
    test("fuera de un paradero de combinación tampoco", () => {
        expect(simular({ ...EJEMPLO, paraderos: [PLAZA] }, A, B).some((x) => x.cambio)).toBe(false);
    });
    test("el cambio ocurre una sola vez aunque sigan juntos", () => {
        const s = simular({ ...EJEMPLO, turnos: 4 }, [FLORERIA, ESQUINA, ESQUINA, ESQUINA, TALLER], [OFICINA, KIOSCO, ESQUINA, ESQUINA, CONSULTORIO]);
        expect(s.filter((x) => x.cambio)).toHaveLength(1);
        expect(s[3].lleva).toEqual([1, 0]);
    });
    test("una calle cerrada no se puede tomar en ese turno, y en otro sí", () => {
        expect(puedeIr(EJEMPLO, 1, PLAZA, PASAJE, 2)).toBe(false);
        expect(puedeIr(EJEMPLO, 1, PLAZA, PASAJE, 3)).toBe(true);
        expect(puedeIr(EJEMPLO, 1, PASAJE, PLAZA, 2), "tampoco al revés").toBe(false);
    });
    test("cada uno va solo por su recorrido; esperar siempre se puede", () => {
        expect(puedeIr(EJEMPLO, 0, FLORERIA, OFICINA, 1)).toBe(false);
        expect(puedeIr(EJEMPLO, 0, KIOSCO, ESQUINA, 1)).toBe(false);
        expect(opciones(EJEMPLO, 0, FLORERIA, 1).sort()).toEqual([FLORERIA, ESQUINA, PLAZA]);
    });
    test("llegar después del plazo no sirve", () => {
        const s = simular({ ...EJEMPLO, pasajeros: [{ destino: CONSULTORIO, plazo: 2 }, { destino: TALLER, plazo: 3 }] }, A, B);
        expect(s.at(-1)).toMatchObject({ llegadas: [null, 3], gana: false });
    });
    test("nadie desaparece ni se duplica", () => {
        for (let k = 0; k < 60; k++) {
            const n = nuevoNivel("medio", k), r = resolver(n)!;
            for (const s of simular(n, ...r)) for (const p of [0, 1]) expect(Number(s.lleva.includes(p)) + Number(s.llegadas[p] !== null)).toBe(1);
        }
    });
});

test.describe("las jugadas", () => {
    const partida: Planes = [[FLORERIA], [OFICINA]];
    test("se mueve el 1, después el 2, y ahí termina el turno", () => {
        expect(leToca(partida)).toBe(0);
        const uno = jugar(EJEMPLO, partida, ESQUINA);
        expect([leToca(uno), turnosHechos(uno)]).toEqual([1, 0]);
        const dos = jugar(EJEMPLO, uno, KIOSCO);
        expect([leToca(dos), turnosHechos(dos)]).toEqual([0, 1]);
        expect(comoVan(EJEMPLO, dos).posiciones).toEqual([ESQUINA, KIOSCO]);
    });
    test("quien ya dejó a su pasajero espera solo, y deshacer vuelve a la última jugada elegida", () => {
        const { nivel, plan: [a, b] } = LECCIONES[2];
        let p: Planes = [[a[0]], [b[0]]];
        for (const x of [a[1], b[1], a[2]]) p = jugar(nivel, p, x);
        const antes = p;
        p = jugar(nivel, p, b[2]);
        expect(comoVan(nivel, p).lleva[1], "el 2 ya llegó").toBeNull();
        p = jugar(nivel, p, a[3]);
        expect(comoVan(nivel, p).gana, "el 2 no pide otra jugada").toBe(true);
        expect(deshacer(nivel, deshacer(nivel, p))).toEqual(antes);
    });
    test("jugar la solución jugada por jugada gana en todos los niveles", () => {
        for (const modo of Object.keys(MODOS_COLECTIVO) as ModoColectivo[]) for (let k = 0; k < 40; k++) {
            const n = nuevoNivel(modo, k), r = resolver(n)!;
            let p: Planes = [[n.inicios[0]], [n.inicios[1]]], v = 0;
            while (!comoVan(n, p).gana && v++ < 30) p = jugar(n, p, r[leToca(p)][p[leToca(p)].length]);
            expect(comoVan(n, p).gana, `${modo} ${k}`).toBe(true);
            while (p[0].length > 1) p = deshacer(n, p);
            expect(p).toEqual([[n.inicios[0]], [n.inicios[1]]]);
        }
    });
});

test.describe("las lecciones", () => {
    for (const [i, l] of LECCIONES.entries()) test(`${l.nombre}: el plan gana en el último turno y hay un texto por jugada`, () => {
        const n = l.nivel;
        expect(contar(n)).toBeGreaterThanOrEqual(1);
        for (const v of [0, 1] as const) for (let t = 1; t < l.plan[v].length; t++) expect(puedeIr(n, v, l.plan[v][t - 1], l.plan[v][t], t), `auto ${v}, turno ${t}`).toBe(true);
        let p: Planes = [[n.inicios[0]], [n.inicios[1]]], jugadas = 0;
        while (!comoVan(n, p).gana && jugadas < 20) { p = jugar(n, p, l.plan[leToca(p)][p[leToca(p)].length]); jugadas++; }
        expect(turnosHechos(p)).toBe(n.turnos);
        expect(l.dice("Ana", "Beto")).toHaveLength(jugadas);
        expect(jugadas).toBeLessThanOrEqual(4 + i * 2);
    });
    test("cada una enseña lo suyo: la segunda no se gana sin esperar, y en la tercera hay una calle cerrada", () => {
        const quietos = (plan: number[]) => plan.filter((x, i) => i > 0 && x === plan[i - 1]).length;
        expect(resolver(LECCIONES[0].nivel)!.map(quietos)).toEqual([0, 0]);
        expect(quietos(resolver(LECCIONES[1].nivel)![0])).toBe(1);
        expect(LECCIONES[2].nivel.cierres).toHaveLength(1);
        expect(contar({ ...LECCIONES[2].nivel, turnos: 2 })).toBe(0);
    });
});

test.describe("los niveles", () => {
    for (const modo of Object.keys(MODOS_COLECTIVO) as ModoColectivo[]) test(`${modo}: siempre tienen solución, pocas, y hay que pensar`, () => {
        test.setTimeout(60_000);
        const m = MODOS_COLECTIVO[modo];
        for (let semilla = 0; semilla < 60; semilla++) {
            const n = nuevoNivel(modo, semilla), r = resolver(n);
            expect(r, `semilla ${semilla}`).not.toBeNull();
            expect(simular(n, ...r!).at(-1)!.gana).toBe(true);
            expect(n.turnos).toBeGreaterThanOrEqual(m.turnos[0]);
            expect(n.turnos).toBeLessThanOrEqual(m.turnos[1]);
            const c = contar(n);
            expect(c).toBeGreaterThanOrEqual(1);
            expect(c).toBeLessThanOrEqual(m.soluciones);
            // Quien corre al paradero más cercano sin mirar al otro no puede ganar siempre: alguien tiene que esperar o desviarse.
            expect(r!.some((plan) => plan.some((p, i) => i > 0 && p === plan[i - 1])) || n.cierres.length > 0, `semilla ${semilla}: hay algo que pensar`).toBe(true);
            expect(new Set(n.lugares.map((l) => `${l.x},${l.y}`)).size).toBe(n.lugares.length);
            for (const v of [0, 1]) expect(n.pasajeros[v].destino).not.toBe(n.inicios[1 - v]);
        }
    });
    test("la misma semilla da el mismo nivel, y cada día el suyo", () => {
        expect(nuevoNivel("dificil", 77)).toEqual(nuevoNivel("dificil", 77));
        expect(delDia("2026-12-20")).toEqual(delDia("2026-12-20"));
        expect(delDia("2026-12-21").semilla).not.toBe(delDia("2026-12-20").semilla);
        expect(generar).toBeInstanceOf(Function);
    });
});
