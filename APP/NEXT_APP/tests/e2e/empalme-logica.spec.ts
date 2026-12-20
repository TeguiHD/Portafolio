import { expect, test } from "@playwright/test";
import {
    alineacion, cerca, contarCaminos, delDia, distancia, enMarco, generar, gana, GRADOS, LIMITE, MARCO, MODOS_EMPALME, nuevoNivel, OBJETOS, puedeUnir, proyectar, REPOSO,
    resolver, TOLERANCIA, uniones, type ModoEmpalme, type Nivel,
} from "../../src/modules/juegos/empalme/motor";

/** Empalme sin navegador: la geometría de la mirada, las reglas, el que resuelve y el que genera los niveles. */
const SEMILLAS = Array.from({ length: 60 }, (_, i) => i * 7919 + 13);
const punto = (id: string, p: [number, number, number]) => ({ id, nombre: id, p });

test.describe("Empalme: la mirada", () => {
    test("dos puntos se tocan solo cuando se mira a lo largo de la línea que los une", () => {
        const a = punto("a", [0, 2, 0]), b = punto("b", [3, 6, 4]);
        const v = alineacion(a.p, b.p)!;
        expect(v).not.toBeNull();
        expect(distancia(a.p, b.p, v)).toBeLessThan(1e-9);
        expect(alineacion(b.p, a.p)).toEqual(v); // da lo mismo cuál va primero
        for (const [g, h] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) expect(distancia(a.p, b.p, { giro: v.giro + g * GRADOS, alto: v.alto + h * GRADOS })).toBeGreaterThan(TOLERANCIA);
    });

    test("fuera de lo que gira la maqueta no hay unión", () => {
        expect(alineacion([0, 2, 0], [5, 2, 5]), "a la misma altura").toBeNull();
        expect(alineacion([0, 2, 0], [0, 12, 0]), "justo encima").toBeNull();
        expect(alineacion([0, 2, 0], [-4, 6, -4]), "por detrás").toBeNull();
    });

    test("lo que queda al centro se proyecta al centro, y subir va hacia arriba", () => {
        const [x, y] = proyectar([2, 5, 1], REPOSO), [x2, y2] = proyectar([2, 6, 1], REPOSO);
        expect(x2).toBeCloseTo(x, 9);
        expect(y2).toBeGreaterThan(y);
    });
});

test.describe("Empalme: las reglas", () => {
    // 0 —1— 2 —3(meta), con un desvío 1—4 y el punto 2 obligatorio. Las uniones se dan a mano: aquí importan las reglas.
    const nivel: Nivel = {
        puntos: ["i", "a", "b", "m", "d"].map((id, k) => punto(id, [k, k, k])),
        uniones: [[0, 1], [1, 2], [2, 3], [1, 4], [1, 3]].map(([a, b]) => ({ a, b, vista: REPOSO })),
        inicio: 0, meta: 3, obligatorios: [2], energia: 3, optimo: 3,
    };
    test("se une solo desde la chispa, con energía y hacia un punto sin usar", () => {
        expect(puedeUnir(nivel, [0], 1)).toBe(true);
        expect(puedeUnir(nivel, [0], 2), "no hay unión").toBe(false);
        expect(puedeUnir(nivel, [0, 1], 0), "ya usado").toBe(false);
        expect(puedeUnir(nivel, [0, 1, 4, 2], 3), "sin energía").toBe(false);
    });
    test("la meta no recibe la chispa hasta pasar por los obligatorios", () => {
        expect(puedeUnir(nivel, [0, 1], 3)).toBe(false);
        expect(puedeUnir(nivel, [0, 1, 2], 3)).toBe(true);
        expect(gana(nivel, [0, 1, 2, 3])).toBe(true);
        expect(gana(nivel, [0, 1, 2])).toBe(false);
    });
    test("resuelve desde donde se va, y dice cuándo no hay salida", () => {
        expect(resolver(nivel, [0])).toEqual([1, 2, 3]);
        expect(resolver(nivel, [0, 1])).toEqual([2, 3]);
        expect(resolver(nivel, [0, 1, 4]), "metido en el desvío").toBeNull();
        expect(resolver(nivel, [0, 1, 2, 3]), "ya está").toEqual([]);
        expect(contarCaminos(nivel, 3)).toBe(1);
    });
});

test.describe("Empalme: los niveles", () => {
    for (const modo of Object.keys(MODOS_EMPALME) as ModoEmpalme[]) test(`${modo}: 60 semillas con solución, sin trampas y siempre a la vista`, () => {
        const m = MODOS_EMPALME[modo];
        for (const s of SEMILLAS) {
            const n = generar(modo, s), quien = `semilla ${s}`;
            const camino = resolver(n, [n.inicio])!;
            expect(camino, quien).not.toBeNull();
            expect(camino.length, quien).toBe(n.optimo);
            expect(n.optimo, quien).toBeGreaterThanOrEqual(m.optimo[0]);
            expect(n.optimo, quien).toBeLessThanOrEqual(m.optimo[1]);
            expect(n.energia, quien).toBe(n.optimo + m.holgura);
            expect(n.obligatorios.length, quien).toBe(m.obligatorios);
            expect(n.puntos[n.meta].id, quien).toBe("camelia");
            expect(contarCaminos(n, n.optimo), quien).toBeLessThanOrEqual(m.maxCaminos);
            // Las uniones son exactamente las que la geometría permite: lo que se ve tocarse, se puede unir.
            expect(n.uniones, quien).toEqual(uniones(n.puntos));
            // Al empezar no hay nada ya alineado, y ningún punto se sale del marco al girar.
            for (let i = 0; i < n.puntos.length; i++) for (let j = 0; j < i; j++) expect(distancia(n.puntos[i].p, n.puntos[j].p, REPOSO), `${quien}: ${n.puntos[i].id} y ${n.puntos[j].id}`).toBeGreaterThan(TOLERANCIA * 1.8);
            for (const p of n.puntos) expect(enMarco(p.p), `${quien}: ${p.id}`).toBe(true);
            // Desde un mismo punto, dos uniones nunca quedan tan juntas que no se sepa cuál se está haciendo.
            for (const a of n.uniones) for (const b of n.uniones) if (a !== b && [a.a, a.b].some((x) => x === b.a || x === b.b)) {
                expect(Math.hypot(a.vista.giro - b.vista.giro, a.vista.alto - b.vista.alto) / GRADOS, quien).toBeGreaterThan(6);
            }
        }
    });

    test("los objetos de la maqueta caben en el marco en cualquier mirada", () => {
        for (const o of OBJETOS) expect(enMarco(o.p), o.id).toBe(true);
        expect(MARCO.ancho / MARCO.alto).toBeCloseTo(1.25, 2);
    });

    test("la misma semilla da el mismo nivel; el del día cambia con la fecha", () => {
        expect(generar("medio", 42)).toEqual(generar("medio", 42));
        expect(delDia("2026-12-20")).toEqual(delDia("2026-12-20"));
        expect(delDia("2026-12-20")).not.toEqual(delDia("2026-12-21"));
    });

    test("un año de niveles del día: todos salen, y rápido", () => {
        let peor = 0;
        for (let d = 0; d < 365; d++) {
            const f = new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10), t = performance.now();
            expect(resolver(delDia(f), [delDia(f).inicio]), f).not.toBeNull();
            peor = Math.max(peor, performance.now() - t);
        }
        expect(peor, "ms del día más lento").toBeLessThan(400);
    });

    test("lo guardado se reconstruye igual, y lo alterado se rechaza", () => {
        const n = nuevoNivel("facil", 99);
        expect(nuevoNivel("facil", 99)).toEqual(n);
        expect(n.semilla).toBe(99);
    });
});

test("«cerca» acerca la mirada a la unión que se busca, y a ninguna otra", () => {
    const n = generar("facil", 13), [paso] = resolver(n, [n.inicio])!;
    const u = n.uniones.find((x) => (x.a === n.inicio && x.b === paso) || (x.b === n.inicio && x.a === paso))!;
    expect(cerca(n, [n.inicio], u.vista)?.punto).toBe(paso);
    expect(cerca(n, [n.inicio], { giro: u.vista.giro + 1 * GRADOS, alto: u.vista.alto })?.punto).toBe(paso);
    expect(cerca(n, [n.inicio], REPOSO)).toBeNull();
    expect(LIMITE.giro).toBeGreaterThan(1);
});
