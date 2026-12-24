import { expect, test } from "@playwright/test";
import { camino, nuevoCerebro, pensar, type NivelBot } from "../../src/modules/juegos/agua/bot";
import { Mandos } from "../../src/modules/juegos/agua/mandos";
import { BALDE, CAJAS, casa, copiar, despeja, DURA, ENTRADA, equipoDe, FUERA, llave, MX, MY, nuevoPartido, paso, PASOS, QUIETO, reloj, REVIENTA, RUEDAS, TOTAL, type Entrada, type Estado, type Suceso } from "../../src/modules/juegos/agua/motor";
import { Adelanto, desempacar, desempacarEntradas, empacar, empacarEntradas, entreFotos, Fila } from "../../src/modules/juegos/agua/red";
import { azarCon } from "../../src/modules/juegos/comun/azar";

const PUESTOS = Array.from({ length: TOTAL }, (_, i) => i), NADIE: Entrada[] = PUESTOS.map(() => QUIETO), con = (i: number, e: Partial<Entrada>): Entrada[] => NADIE.map((q, k) => (k === i ? { ...q, ...e } : q));
const correr = (e: Estado, n: number, entradas: (t: number) => Entrada[] = () => NADIE) => { const s: Suceso[] = []; for (let i = 0; i < n; i++) s.push(...paso(e, entradas(i))); return s; };
/** Ya jugando, sin vecina y con cada quien en su casa. */
function enJuego(azar = 7) { const e = nuevoPartido(azar); correr(e, ENTRADA); e.proximo = 1e9; return e; }
const poner = (e: Estado, i: number, x: number, y: number, mas = {}) => Object.assign(e.jugadores[i]!, { x, y, vx: 0, vy: 0, inmune: 0, ...mas });
const jugar = (s: number, a: NivelBot, b: NivelBot, mirar?: (e: Estado) => void) => { const e = nuevoPartido(s), c = PUESTOS.map(nuevoCerebro), z = azarCon(s + 90); let n = 0; while (e.fase !== "fin" && n++ < 60 * 400) { paso(e, PUESTOS.map((i) => pensar(e, i, equipoDe(i) ? b : a, c[i]!, z))); mirar?.(e); } return e; };

test.describe("guerra de agua: reglas", () => {
    test("parte en tres segundos y el reloj corre solo mientras se juega", () => {
        const e = nuevoPartido(1);
        expect(reloj(e)).toBe("2:00"); expect(correr(e, ENTRADA - 1)).toEqual([]); expect(e.reloj).toBe(DURA);
        expect(correr(e, 1)).toEqual([{ que: "empieza" }]); correr(e, PASOS); expect(reloj(e)).toBe("1:59");
    });

    test("el chorro moja al rival que tiene delante, no a los del mismo equipo, y no atraviesa un auto", () => {
        const e = enJuego(); poner(e, 0, -1, -2.2); poner(e, 1, 2, -2.2); poner(e, 2, 0.6, -2.2); correr(e, 60, () => con(0, { mx: 60, riega: true }));
        expect(e.jugadores[1]!.mojado).toBeGreaterThan(10); expect(e.jugadores[2]!.mojado).toBe(0);
        const auto = CAJAS.find((c) => c.que === "auto")!, f = enJuego(); poner(f, 0, auto.x - auto.w / 2 - 0.6, auto.y); poner(f, 1, auto.x + auto.w / 2 + 0.6, auto.y); correr(f, 60, () => con(0, { mx: 60, riega: true }));
        expect(f.jugadores[1]!.mojado).toBe(0);
        expect(despeja(auto.x - 3, auto.y, 1, 0, 9)).toBeCloseTo(3 - auto.w / 2, 5);
    });

    test("quien se empapa da un punto, se seca tres segundos y vuelve seco a su casa sin que lo mojen al tiro", () => {
        const e = enJuego(); poner(e, 0, -1, -2.2); poner(e, 1, 1, -2.2, { mojado: 99.5 });
        const s = correr(e, 30, () => con(0, { mx: 60, riega: true })); expect(s).toContainEqual({ que: "remojon", quien: 1, por: 0 }); expect(e.puntos).toEqual([1, 0]); expect(e.jugadores[0]!.suma).toBe(1);
        const v = correr(e, FUERA); expect(v).toContainEqual({ que: "seco", quien: 1 }); const j = e.jugadores[1]!; expect([j.x, j.y]).toEqual(casa(1)); expect(j.mojado).toBe(0); expect(j.inmune).toBeGreaterThan(0);
        poner(e, 0, j.x - 1.5, j.y); e.jugadores[1]!.inmune = 40; e.jugadores[0]!.agua = 100; correr(e, 30, () => con(0, { mx: 60, riega: true })); expect(e.jugadores[1]!.mojado).toBe(0);
    });

    test("el agua se acaba; en la llave se carga, y en el grifo el doble de rápido pero mojándose", () => {
        const e = enJuego(); poner(e, 0, -5, 1.2); correr(e, 200, () => con(0, { mx: 60, riega: true })); expect(e.jugadores[0]!.agua).toBeLessThan(1); expect(e.jugadores[0]!.chorro).toBeLessThan(1);
        const carga = (x: number, y: number) => { const f = enJuego(); poner(f, 0, x, y, { agua: 0 }); correr(f, 50); return f.jugadores[0]!; }, [lx, ly] = llave(0), a = carga(lx, ly), b = carga(-0.9, 0);
        expect(b.agua).toBeGreaterThan(a.agua * 1.7); expect(a.mojado).toBe(0); expect(b.mojado).toBeGreaterThan(3); expect(carga(-5, 1.2).agua).toBeLessThan(5);
    });

    test("un globo pasa por encima de los autos, moja más de cerca y no se tiran dos con el botón apretado", () => {
        const auto = CAJAS.find((c) => c.que === "auto")!, tiro = (lejos: number) => { const e = enJuego(); poner(e, 0, auto.x - auto.w / 2 - 0.7, auto.y); poner(e, 1, auto.x + auto.w / 2 + 0.7, auto.y + lejos); const d = auto.w + 1.4, s = correr(e, 120, () => con(0, { mx: Math.round((d / 7) * 100), lanza: true })); return { s, e, m: e.jugadores[1]!.mojado }; };
        const cerca = tiro(0), medio = tiro(REVIENTA * 0.7), lejos = tiro(REVIENTA + 0.6);
        expect(cerca.s.filter((x) => x.que === "lanza")).toHaveLength(1); expect(cerca.s.filter((x) => x.que === "revienta")).toHaveLength(1);
        // Entre que lo mojan y que se mide, ya se secó un poco: se compara, no se exige la cifra exacta.
        expect(cerca.m).toBeGreaterThan(medio.m); expect(medio.m).toBeGreaterThan(10); expect(lejos.m).toBe(0);
    });

    test("la vecina avisa antes, y el balde moja a cualquiera de los dos equipos", () => {
        const e = enJuego(); e.proximo = 1; const [a] = correr(e, 1); expect(a!.que).toBe("aviso"); const b = { ...e.balde! }; expect(b.en).toBeGreaterThan(PASOS);
        poner(e, 0, b.x, b.y); poner(e, 1, b.x + 0.8, b.y); poner(e, 3, b.x > 0 ? b.x - BALDE - 1 : b.x + BALDE + 1, b.y);
        for (let i = 0; i < b.en; i++) { poner(e, 0, b.x, b.y); poner(e, 1, b.x + 0.8, b.y); paso(e, NADIE); }
        expect(e.balde).toBeNull(); expect(e.jugadores[0]!.mojado).toBeGreaterThan(40); expect(e.jugadores[1]!.mojado).toBeGreaterThan(40); expect(e.jugadores[3]!.mojado).toBe(0);
    });

    test("empatados al final, el próximo remojón gana; con ventaja, termina ahí mismo", () => {
        const e = enJuego(); e.reloj = 1; expect(correr(e, 1)).toEqual([{ que: "oro" }]); correr(e, 200); expect(e.fase).toBe("juego");
        poner(e, 1, 1, -2.2, { mojado: 99.5 }); poner(e, 0, -1, -2.2); expect(correr(e, 30, () => con(0, { mx: 60, riega: true })).at(-1)).toEqual({ que: "fin", gana: 0 });
        const f = enJuego(); f.puntos = [2, 5]; f.reloj = 1; expect(correr(f, 1)).toEqual([{ que: "fin", gana: 1 }]);
    });

    test("nadie se sale del pasaje ni queda dentro de un auto, y todos los partidos terminan", () => {
        for (const [s, a, b] of [[11, "facil", "dificil"], [12, "medio", "medio"], [13, "dificil", "dificil"]] as [number, NivelBot, NivelBot][]) {
            let mal = 0; // Se cuenta y se comprueba al final: un expect por paso haría lenta la prueba.
            const e = jugar(s, a, b, (x) => { for (const j of x.jugadores) if (!Number.isFinite(j.x + j.y + j.mira) || Math.abs(j.x) > MX || Math.abs(j.y) > MY || CAJAS.some((c) => Math.abs(j.x - c.x) < c.w / 2 && Math.abs(j.y - c.y) < c.h / 2) || RUEDAS.some((c) => Math.hypot(j.x - c.x, j.y - c.y) < c.r)) mal++; });
            expect(mal).toBe(0); expect(e.fase).toBe("fin"); expect(e.puntos[0] + e.puntos[1]).toBeGreaterThan(5);
        }
    });

    test("un equipo mejor gana casi siempre, sin importar el lado", () => {
        let gana = 0; for (let s = 1; s <= 8; s++) { const lado = s % 2, e = jugar(s, lado ? "dificil" : "facil", lado ? "facil" : "dificil"); if (e.puntos[lado ? 0 : 1] > e.puntos[lado ? 1 : 0]) gana++; } expect(gana).toBeGreaterThanOrEqual(7);
    });

    test("los bots rodean lo que tapa: desde cualquier rincón llegan al grifo y a la llave", () => {
        const pegados: string[] = [];
        for (const [x, y] of [[-8, -4.4], [-8, 4.4], [8, -4.4], [8, 4.4], [-3.5, 4.4], [3.5, -4.4], [-5.5, 0.3], [5.5, -0.3]]) for (const [hx, hy] of [[-0.85, 0.3], llave(0), llave(1)]) {
            const e = enJuego(); PUESTOS.slice(1).forEach((k) => (e.jugadores[k]!.fuera = 1e6)); poner(e, 0, x!, y!); let n = 0; const j = e.jugadores[0]!;
            while (Math.hypot(j.x - hx!, j.y - hy!) > 0.8 && n++ < 900) { const [u, v] = camino(j.x, j.y, hx!, hy!), l = Math.hypot(u, v) || 1; paso(e, con(0, { x: Math.round((u / l) * 100), y: Math.round((v / l) * 100) })); }
            if (n >= 900) pegados.push(`${x},${y} → ${hx},${hy}`);
        }
        expect(pegados).toEqual([]);
    });
});

test.describe("guerra de agua: mandos", () => {
    const mundo = (x: number, y: number): [number, number] => [x, y], yo = { x: 0, y: 0 };
    test("en diagonal no se corre más rápido, y sin mouse la mira queda en automático", () => {
        const m = new Mandos(); m.apretar("KeyD", true); m.apretar("KeyS", true); m.apretar("Space", true); const { entrada, mira } = m.leer(yo, mundo);
        expect(Math.hypot(entrada.x, entrada.y)).toBeCloseTo(100, -1); expect([entrada.mx, entrada.my, entrada.riega]).toEqual([0, 0, true]); expect(mira).toBeNull();
    });
    test("el mouse apunta donde está el cursor, con tope en el alcance", () => {
        const m = new Mandos(); m.mueveCursor({ x: 3.5, y: 0 }); m.clic = true; expect(m.leer(yo, mundo).entrada).toMatchObject({ mx: 50, my: 0, riega: true });
        m.mueveCursor({ x: 0, y: 40 }); expect(m.leer(yo, mundo).entrada).toMatchObject({ mx: 0, my: 100 });
    });
    test("un toque riega un rato solo, y el globo sale una vez al levantar el dedo", () => {
        const m = new Mandos(); m.pulso = 3; expect([1, 2, 3, 4].map(() => m.leer(yo, mundo).entrada.riega)).toEqual([true, true, true, false]);
        m.tira = { mira: { x: 1, y: 0 }, pasos: 3 }; const l = [1, 2, 3, 4].map(() => m.leer(yo, mundo).entrada); expect(l.map((x) => x.lanza)).toEqual([true, true, true, false]); expect(l[0]!.mx).toBe(100);
    });
});

test.describe("guerra de agua: por enlace", () => {
    const enMedio = (s: number, n: number) => { const e = nuevoPartido(s), c = PUESTOS.map(nuevoCerebro), z = azarCon(s); let l = NADIE; for (let i = 0; i < n; i++) { l = PUESTOS.map((k) => pensar(e, k, "medio", c[k]!, z)); paso(e, l); } return { e, l }; };

    test("una foto viaja completa, cabe en un mensaje y sigue el mismo partido", () => {
        let largo = 0;
        for (let s = 1; s <= 6; s++) {
            const { e, l } = enMedio(s, 900 + s * 420), t = empacar(e, l, [0, 5, 0, 7, 0, 0]), f = desempacar(t)!; largo = Math.max(largo, t.length);
            expect(f.acuses).toEqual([0, 5, 0, 7, 0, 0]); expect(f.entradas).toEqual(l); expect(f.estado.puntos).toEqual(e.puntos); expect(f.estado.globos).toHaveLength(e.globos.length); expect(f.estado.azar).toBe(e.azar); expect(!!f.estado.balde).toBe(!!e.balde);
            const a = copiar(e); correr(a, 20, () => l); correr(f.estado, 20, () => l); PUESTOS.forEach((i) => { expect(Math.abs(a.jugadores[i]!.x - f.estado.jugadores[i]!.x)).toBeLessThan(0.05); expect(a.jugadores[i]!.fuera).toBe(f.estado.jugadores[i]!.fuera); });
        }
        expect(largo).toBeLessThan(4096);
    });

    test("lo mal formado se descarta", () => {
        const { e, l } = enMedio(3, 900), bueno = empacar(e, l, []), con_ = (i: number, v: unknown) => { const a = JSON.parse(bueno.slice(1)); a[i] = v; return `F${JSON.stringify(a)}`; };
        expect(desempacar(bueno)).not.toBeNull();
        for (const t of ["", "F", "Fnada", "F[]", "F{}", "X" + bueno.slice(1), bueno.slice(0, -4) + "]", con_(1, 9), con_(14, 1e7), con_(19, -400), con_(29, 6), con_(14, "a"), con_(14, null), con_(0, 1e12)]) expect(desempacar(t), t.slice(0, 40)).toBeNull();
        for (const t of ["", "E", "E[]", "E[1,2]", "Enada", "F[1]"]) expect(desempacarEntradas(t), t).toBeNull();
        // Una mira fuera de rango no apunta más lejos: se recorta.
        expect(desempacarEntradas(empacarEntradas(4, [{ ...QUIETO, x: 900, mx: -900, riega: true }]))!.lista.at(-1)).toEqual({ ...QUIETO, x: 100, mx: -100, riega: true });
    });

    test("aunque se pierdan mensajes, quien lleva el partido recibe cada entrada una sola vez", () => {
        const f = new Fila(), mandadas = Array.from({ length: 40 }, (_, i) => ({ ...QUIETO, x: i + 1 })), tomadas: number[] = [];
        for (let i = 2; i <= 40; i += 2) { if (i % 6) { const d = desempacarEntradas(empacarEntradas(i, mandadas.slice(0, i)))!; f.recibir(d.ultima, d.lista); } tomadas.push(f.tomar().x, f.tomar().x); }
        const nuevas = tomadas.filter((x, i) => x && x !== tomadas[i - 1]); expect(nuevas).toEqual([...nuevas].sort((a, b) => a - b)); expect(new Set(nuevas).size).toBe(nuevas.length); expect(nuevas.length).toBeGreaterThan(30);
    });

    test("quien está de visita se adelanta y termina donde dice la foto", () => {
        const real = enJuego(9), a = new Adelanto(1), corre: Entrada = { ...QUIETO, x: -100 }; a.corregir(desempacar(empacar(real, NADIE, NADIE.map(() => 0)))!);
        for (let i = 0; i < 12; i++) a.avanzar(corre); expect(a.estado!.jugadores[1]!.x).toBeLessThan(real.jugadores[1]!.x - 0.2);
        for (let i = 0; i < 12; i++) paso(real, con(1, corre)); a.corregir(desempacar(empacar(real, con(1, corre), [0, a.numero, 0, 0, 0, 0]))!); expect(a.estado!.jugadores[1]!.x).toBeCloseTo(real.jugadores[1]!.x, 1);
    });

    test("entre dos fotos se reconoce quién empapó a quién, el aviso del balde y el final", () => {
        const a = enJuego(), b = copiar(a); b.t += 4; b.jugadores[1]!.fuera = FUERA; b.jugadores[2]!.suma = 1; b.puntos = [1, 0]; b.balde = { x: 1, y: 0, en: 90 };
        expect(entreFotos(a, b)).toEqual([{ que: "remojon", quien: 1, por: 2 }, { que: "aviso", x: 1, y: 0 }]); const c = copiar(b); c.t += 4; c.fase = "fin"; expect(entreFotos(b, c)).toEqual([{ que: "fin", gana: 0 }]);
        expect(entreFotos(null, nuevoPartido(1))).toEqual([]); expect(entreFotos(b, a)).toEqual([{ que: "empieza" }]);
    });
});
