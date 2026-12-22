import { expect, test } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { cruzan, giroEntre, mañaDe, META_DUO, nuevoVuelo, PASOS, paso, piensa, rivalesDe, SUELO, VIDAS, type Estado, type Suceso, type Volantin } from "../../src/modules/juegos/volantines/motor";

/** Las reglas de Volantines, sin navegador: el botón, los cruces, quién corta a quién y que el juego sea justo. */
const vuelo = (modo: "solo" | "duo" = "duo", semilla = 7, forma: [number, number] = [160, 100]) => nuevoVuelo(modo, ...forma, azarCon(semilla));
const poner = (v: Volantin, x: number, y: number, ang = 0) => Object.assign(v, { x, y, ang, vx: 0, vy: 0, nuevo: 0 });
const correr = (e: Estado, segundos: number, entradas: (e: Estado) => boolean[] = () => [false, false]) => { const todos: Suceso[] = []; for (let i = 0; i < segundos * PASOS && !e.fin; i++) todos.push(...paso(e, entradas(e))); return todos; };

test("sin recoger da vueltas casi en su lugar; al recoger sale derecho hacia donde apunta", () => {
    const e = vuelo(), v = poner(e.volantines[0]!, 80, 60, 0);
    correr(e, 1);
    expect(Math.hypot(v.x - 80, v.y - 60)).toBeLessThan(14);
    poner(v, 40, 50, Math.PI / 4);
    correr(e, 0.8, () => [true, false]);
    expect(v.ang).toBeCloseTo(Math.PI / 4, 5);
    expect(Math.atan2(v.y - 50, v.x - 40)).toBeCloseTo(Math.PI / 4, 0);
    expect(Math.hypot(v.x - 40, v.y - 50)).toBeGreaterThan(28);
});

test("nunca se sale del cielo ni toca el suelo", () => {
    const e = vuelo("duo", 3), azar = azarCon(5); let a = false, b = false;
    let fuera = 0;
    for (let i = 0; i < 90 * PASOS && !e.fin; i++) {
        if (azar() < 0.03) a = !a;
        if (azar() < 0.03) b = !b;
        paso(e, [a, b]);
        for (const v of e.volantines) if (!(v.x >= 5 && v.x <= 155 && v.y >= SUELO && v.y <= 95 && Number.isFinite(v.ang))) fuera++;
    }
    expect(fuera).toBe(0);
});

test("dos hilos se cruzan donde corresponde, y si no se tocan no hay cruce", () => {
    const e = vuelo(), [a, b] = e.volantines as [Volantin, Volantin];
    poner(a, 115.2, 60); poner(b, 44.8, 60); // Cada uno sobre la mano del otro: se cruzan al medio.
    const c = cruzan(a, b)!;
    expect([c.x, c.y, c.ta, c.tb].map((n) => Math.round(n * 100) / 100)).toEqual([80, 30, 0.5, 0.5]);
    poner(a, 40, 60); poner(b, 120, 60);
    expect(cruzan(a, b)).toBeNull();
});

test("corta el que recoge; más rápido mientras más cerca del volantín ajeno", () => {
    const tiempo = (x: number) => { // Segundos que aguanta el hilo de B, quieto, cruzado por A que recoge.
        const e = vuelo(), [a, b] = e.volantines as [Volantin, Volantin];
        for (let i = 1; i < 600; i++) {
            poner(a, x, 80, 0); poner(b, 60, 60, 0);
            const s = paso(e, [true, false]).find((z) => z.que === "corte");
            if (s && s.que === "corte") { expect([s.de, s.a]).toEqual([0, 1]); return i / PASOS; }
        }
        return Infinity;
    };
    const arriba = tiempo(75), abajo = tiempo(150);
    expect(arriba).toBeLessThan(0.75);
    expect(abajo).toBeGreaterThan(arriba * 1.2);
    expect(abajo).toBeLessThan(3);
});

test("si los dos recogen, dura más; y nunca caen los dos en el mismo instante", () => {
    const e = vuelo(), [a, b] = e.volantines as [Volantin, Volantin]; let n = 0;
    for (; n < 600 && !e.cortes[0] && !e.cortes[1]; n++) { poner(a, 115.2, 60); poner(b, 44.8, 60); paso(e, [true, true]); }
    expect(n / PASOS).toBeGreaterThan(1);
    expect(e.cortes[0] + e.cortes[1]).toBe(1);
});

test("de a dos: gana quien llega a cinco cortes, y el cortado vuelve a encumbrar", () => {
    const e = vuelo(), sucesos: Suceso[] = [];
    for (let i = 0; i < 120 * PASOS && !e.fin; i++) {
        const [a, b] = [0, 1].map((n) => e.volantines.find((v) => v.bando === n));
        if (a && b && !a.nuevo && !b.nuevo) { poner(a, 75, 80); poner(b, 60, 60); }
        sucesos.push(...paso(e, [true, false]));
    }
    expect(e.cortes).toEqual([META_DUO, 0]);
    expect(sucesos.at(-1)).toEqual({ que: "fin", gana: 0 });
    expect(paso(e, [true, true])).toEqual([]);
});

test("a solas: los puntos se multiplican al cortar seguido y pillar un cortado da más", () => {
    const e = vuelo("solo", 4); correr(e, 4);
    expect(e.ola).toBe(1);
    e.volantines = e.volantines.filter((v) => v.bando === 0);
    const yo = e.volantines[0]!, cortar = () => { const r: Volantin = { ...yo, id: ++e.serie, bando: 2, ancla: 140, nuevo: 0, hilo: 0.01, cerebro: { objetivo: 0, espera: 99, animo: 0 } }; poner(r, 60, 60); poner(yo, 90, 85); yo.hilo = 1; e.volantines.push(r); return paso(e, [true]).filter((s) => s.que === "corte"); };
    expect(cortar()).toMatchObject([{ de: 0, a: 2, puntos: 100, racha: 1 }]);
    expect(cortar()).toMatchObject([{ puntos: 200, racha: 2 }]);
    expect(e.puntos).toBe(300);
    e.pausa = 99;
    poner(yo, 150, 20); correr(e, 0.5);
    const s = e.sueltos[0]!, antes = e.puntos; e.sueltos = [s]; poner(yo, s.x, s.y);
    expect(paso(e, [false])).toContainEqual(expect.objectContaining({ que: "pillado", puntos: 50 }));
    expect(e.puntos).toBe(antes + 50);
    // Al pasar los mil, un volantín de repuesto; una sola vez.
    e.puntos = 960; const vidas = e.vidas; poner(yo, 150, 20); yo.hilo = 1; e.sueltos = [{ x: 150, y: 20, ang: 0, pinta: 2, t: 1, de: 2 }];
    expect(paso(e, [false]).map((s) => s.que)).toEqual(["repuesto", "pillado"]);
    expect(e.vidas).toBe(vidas + 1);
});

test("cada ola trae más rivales y con más maña, hasta un tope", () => {
    expect([1, 2, 3, 5, 7, 9, 20].map(rivalesDe)).toEqual([1, 1, 2, 3, 4, 5, 5]);
    expect(mañaDe(1)).toBeLessThan(0.25);
    expect(mañaDe(30)).toBe(1);
    expect(giroEntre(3, -3)).toBeCloseTo(2 * Math.PI - 6, 5);
});

/** Una persona que juega con intención: el mismo criterio de los rivales, con la maña dada. */
const jugarSolo = (semilla: number, maña: number, forma: [number, number]) => {
    const e = vuelo("solo", semilla, forma);
    for (let i = 0; i < 400 * PASOS && !e.fin; i++) { const yo = e.volantines.find((v) => v.bando === 0); if (yo) yo.maña = maña; paso(e, [!!yo && piensa(e, yo)]); }
    return e;
};
for (const [pantalla, forma] of [["computador", [160, 100]], ["teléfono", [88, 165]]] as [string, [number, number]][]) {
    test(`es justo en el ${pantalla}: sin tocar nada se pierde, jugando bien se avanza y nadie queda para siempre`, () => {
        const semillas = [1, 2, 3, 4, 5, 6, 7, 8], quietos = semillas.map((s) => { const e = vuelo("solo", s, forma); correr(e, 400); return e; }), buenos = semillas.map((s) => jugarSolo(s, 0.8, forma));
        const media = (l: Estado[], f: (e: Estado) => number) => l.reduce((n, e) => n + f(e), 0) / l.length;
        console.log(pantalla, "quieto", quietos.map((e) => `${e.ola}/${e.puntos}/${Math.round(e.t)}s`).join(" "), "| bueno", buenos.map((e) => `${e.ola}/${e.puntos}/${Math.round(e.t)}s`).join(" "));
        expect(quietos.map((e) => [e.fin, e.vidas])).toEqual(semillas.map(() => [true, 0]));
        expect(media(quietos, (e) => e.t)).toBeGreaterThan(20);
        expect(media(quietos, (e) => e.ola)).toBeLessThan(3);
        expect(media(buenos, (e) => e.ola)).toBeGreaterThan(3);
        expect(media(buenos, (e) => e.puntos)).toBeGreaterThan(400);
        // Con ritmo: entre rivales cortados no pasan más de veinte segundos.
        expect(media(buenos, (e) => e.t / (e.cortes[0] + VIDAS))).toBeLessThan(20);
    });
}
