import { expect, test } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { nuevoCerebro, pensar, type NivelBot } from "../../src/modules/juegos/taca/bot";
import { esTecla, Mandos } from "../../src/modules/juegos/taca/mandos";
import { ADELANTE, ARCO, ATRAS, BARRAS, CARGA_LLENA, copiar, GOLES_GANA, ladoDe, MX, MY, nuevoPartido, paso, PIE, QUIETO, R, type Entrada, type Estado, type Suceso } from "../../src/modules/juegos/taca/motor";
import { Adelanto, desempacar, desempacarEntradas, empacar, empacarEntradas, Fila } from "../../src/modules/juegos/taca/red";

const NADIE: Entrada[] = [QUIETO, QUIETO];
const correr = (e: Estado, n: number, entradas: (t: number) => Entrada[] = () => NADIE) => { const s: Suceso[] = []; for (let i = 0; i < n; i++) s.push(...paso(e, entradas(i))); return s; };
/** Un partido ya en juego, con la bola donde se pida. */
function enJuego(x: number, y: number, vx = 0, vy = 0) { const e = nuevoPartido(7); correr(e, 70); Object.assign(e.bola, { x, y, vx, vy }); e.quieta = 0; return e; }
const partido = (semilla: number, a: NivelBot, b: NivelBot, mirar?: (e: Estado) => void, tope = 60 * 900) => {
    const e = nuevoPartido(semilla), c = [nuevoCerebro(), nuevoCerebro()], z = azarCon(semilla + 90);
    while (e.fase !== "fin" && e.t < tope) { paso(e, [pensar(e, 0, a, c[0], z), pensar(e, 1, b, c[1], z)]); mirar?.(e); }
    return e;
};

test.describe("taca-taca: la mesa", () => {
    test("once por lado, uno-dos-cinco-tres, y las dos mitades son iguales", () => {
        for (const equipo of [0, 1] as const) expect(BARRAS.filter((b) => b.equipo === equipo).map((b) => b.monos.length).sort((x, y) => x - y)).toEqual([1, 2, 3, 5]);
        BARRAS.forEach((b, i) => { const o = BARRAS[7 - i]; expect(o.x).toBe(-b.x); expect(o.equipo).not.toBe(b.equipo); expect(o.monos).toEqual(b.monos); });
    });

    test("ningún mono atraviesa la orilla, y todo el ancho queda al alcance de cada barra de campo", () => {
        for (const b of BARRAS) {
            const borde = Math.max(...b.monos) + b.corre + PIE.ancho; expect(borde).toBeLessThanOrEqual(MY);
            if (b.monos.length === 1) { expect(b.corre + PIE.ancho).toBeGreaterThan(ARCO); continue; }
            for (let y = -MY + R + 26; y <= MY - R - 26; y += 5) expect(b.monos.some((m) => Math.abs(y - m) <= b.corre + PIE.ancho + 4), `${b.x} ${y}`).toBe(true);
        }
    });

    test("la bola quieta en cualquier parte termina al alcance de alguien", () => {
        let lejos = 0;
        for (let x = -MX + 40; x <= MX - 40; x += 40) for (const y of [-300, -160, 0, 160, 300]) {
            if (Math.abs(x) > 500 && Math.abs(y) < ARCO) continue;
            const e = enJuego(x, y); e.barras.forEach((b) => { b.y = 0; });
            let puede = false;
            for (let i = 0; i < 240 && !puede; i++) { paso(e, NADIE); puede = e.fase !== "juego" || BARRAS.some((b) => { const d = (e.bola.x - b.x) * ladoDe(b.equipo); return d > ATRAS && d < ADELANTE; }); }
            if (!puede) lejos++;
        }
        expect(lejos).toBe(0);
    });
});

test.describe("taca-taca: golpes y goles", () => {
    /** El delantero del medio, con la bola justo adelante y la mesa despejada. */
    const tiro = (pasos: number, corrida = 0, equipo: 0 | 1 = 0) => {
        const lado = ladoDe(equipo), i = equipo ? 2 : 5, e = enJuego((BARRAS[i].x + 27 * lado), corrida); e.barras.forEach((b, k) => { if (BARRAS[k].equipo !== equipo) { b.modo = 1; b.g = 70 * lado; } });
        let v = 0, vy = 0, golpes = 0;
        for (let k = 0; k < pasos + 14; k++) { const q = { y: 0, patea: k < pasos }; for (const s of paso(e, equipo ? [QUIETO, q] : [q, QUIETO])) if (s.que === "golpe") golpes++; if (Math.abs(e.bola.vx) > Math.abs(v)) { v = e.bola.vx; vy = e.bola.vy; } }
        return { v, vy, golpes };
    };
    test("mantener carga: el toque pasa, el tiro cargado sale mucho más fuerte, y cada equipo patea hacia su arco rival", () => {
        const toque = tiro(1), lleno = tiro(CARGA_LLENA + 5);
        expect(toque.golpes).toBe(1); expect(lleno.golpes).toBe(1);
        expect(toque.v).toBeGreaterThan(8); expect(lleno.v).toBeGreaterThan(toque.v * 1.5);
        expect(tiro(CARGA_LLENA + 5, 0, 1).v).toBeCloseTo(-lleno.v, 5);
    });

    test("se apunta con el lugar del pie: pegarle corrido manda la bola en diagonal", () => {
        const centro = tiro(20), arriba = tiro(20, 9), abajo = tiro(20, -9);
        expect(Math.abs(centro.vy)).toBeLessThan(0.5); expect(arriba.vy).toBeGreaterThan(2); expect(abajo.vy).toBeCloseTo(-arriba.vy, 5);
    });

    test("un mono parado ataja; levantado, la bola pasa por debajo", () => {
        const e = enJuego(-160, 0, -20); correr(e, 25); expect(e.goles).toEqual([0, 0]); expect(e.bola.x).toBeGreaterThan(-380);
        const o = enJuego(-420, 0, -14); const s = correr(o, 40, () => [{ y: 0, patea: true }, QUIETO]);
        expect(s.some((x) => x.que === "gol")).toBe(true);
    });

    test("ni el tiro más fuerte atraviesa a un mono que está en su camino", () => {
        for (let k = 0; k < 40; k++) { const e = enJuego(-480 + k * 0.9 + 60, 0, -34); correr(e, 8); expect(e.fase, `desde ${k}`).toBe("juego"); expect(e.bola.x).toBeGreaterThan(-525); }
    });

    test("gol del que ataca hacia ese lado; la bola vuelve a entrar y a los cinco termina", () => {
        const e = enJuego(560, 60, 20); const s = correr(e, 10);
        expect(s.find((x) => x.que === "gol")).toMatchObject({ equipo: 0 }); expect(e.goles).toEqual([1, 0]);
        correr(e, 260); expect(["saque", "juego"]).toContain(e.fase); expect(Math.abs(e.bola.x)).toBeLessThan(MX);
        const f = enJuego(-560, -60, -20); f.goles = [2, GOLES_GANA - 1];
        expect(correr(f, 260).at(-1)).toEqual({ que: "fin", gana: 1 }); expect(paso(f, NADIE)).toEqual([]);
    });

    test("nadie puede dormirse con la bola: si se queda quieta, la mesa la mueve", () => {
        const e = enJuego(-348, 120); expect(correr(e, 60 * 12).some((x) => x.que === "empujon")).toBe(true);
    });
});

test.describe("taca-taca: el bot", () => {
    test("los partidos terminan, la bola nunca se sale y nada queda trabado, en cualquier nivel", () => {
        for (const [s, a, b] of [[1, "facil", "facil"], [2, "medio", "medio"], [3, "dificil", "dificil"], [4, "facil", "dificil"]] as [number, NivelBot, NivelBot][]) {
            let fuera = 0;
            const e = partido(s, a, b, (q) => { if (!Number.isFinite(q.bola.x + q.bola.y) || Math.abs(q.bola.y) > MY - R + 9 || (Math.abs(q.bola.x) > MX && Math.abs(q.bola.y) > ARCO + 4)) fuera++; });
            expect(e.fase, `${a} contra ${b}`).toBe("fin"); expect(fuera).toBe(0); expect(e.t / 60).toBeGreaterThan(20);
        }
    });

    test("un nivel mejor gana casi siempre", () => {
        let alto = 0, medio = 0;
        for (let s = 1; s <= 10; s++) { alto += +(partido(s, "dificil", "medio").goles[0] === GOLES_GANA); medio += +(partido(s + 40, "facil", "medio").goles[1] === GOLES_GANA); }
        expect(alto).toBeGreaterThanOrEqual(8); expect(medio).toBeGreaterThanOrEqual(8);
    });

    test("al fácil se le gana aunque uno solo siga la bola con la vista y patee sin apuntar", () => {
        let gana = 0;
        for (let s = 1; s <= 8; s++) {
            const e = nuevoPartido(s), c = nuevoCerebro(), z = azarCon(s); let y = 0;
            while (e.fase !== "fin" && e.t < 60 * 900) {
                const b = BARRAS[e.mano[0]], m = b.monos.reduce((p, q) => (Math.abs(q - e.bola.y) < Math.abs(p - e.bola.y) ? q : p)), d = e.bola.x - b.x;
                y += Math.max(-5, Math.min(5, ((e.bola.y - m) / b.corre) * 100 - y)); y = Math.max(-100, Math.min(100, y));
                paso(e, [{ y: Math.round(y), patea: d > -34 && d < 50 && e.t % 30 < 18 }, pensar(e, 1, "facil", c, z)]);
            }
            gana += +(e.goles[0] === GOLES_GANA);
        }
        expect(gana).toBeGreaterThanOrEqual(5);
    });
});

test.describe("taca-taca: los mandos", () => {
    test("a solas valen las dos mitades del teclado; de a dos, cada quien la suya", () => {
        const m = new Mandos(); m.apretar("KeyW", true); m.apretar("Enter", true);
        for (let i = 0; i < 10; i++) m.leer(0, false);
        const solo = m.leer(0, false); expect(solo.y).toBeGreaterThan(20); expect(solo.patea).toBe(true);
        const d = new Mandos(); d.apretar("KeyW", true); d.apretar("Enter", true); d.apretar("ArrowDown", true);
        for (let i = 0; i < 10; i++) { d.leer(0, true); d.leer(1, true); }
        expect(d.leer(0, true)).toMatchObject({ patea: false }); expect(d.leer(1, true)).toMatchObject({ patea: true });
        expect(d.leer(0, true).y).toBeGreaterThan(20); expect(d.leer(1, true).y).toBeLessThan(-20);
    });

    test("nunca pasa del tope, el dedo que suelta pega una vez y todo se suelta al salir", () => {
        const m = new Mandos(); m.poner(0, 900); expect(m.leer(0, true).y).toBe(100);
        m.pulso[0] = 3; expect([1, 2, 3, 4, 5].map(() => m.leer(0, true).patea)).toEqual([true, true, true, false, false]);
        m.apretar("Space", true); m.patea[1] = true; m.soltarTodo(); expect(m.leer(0, true).patea).toBe(false); expect(m.leer(1, true).patea).toBe(false);
    });

    test("con el teléfono parado las barras van de lado: ahí mandan izquierda y derecha", () => {
        const m = new Mandos(); m.alta = true; m.apretar("ArrowRight", true); for (let i = 0; i < 5; i++) m.leer(1, true); expect(m.leer(1, true).y).toBeGreaterThan(0);
        expect(esTecla("ArrowRight", false)).toBe(false); expect(esTecla("ArrowRight", true)).toBe(true);
    });
});

test.describe("taca-taca: por enlace", () => {
    test("la foto viaja completa y corta; lo mal formado se descarta", () => {
        const e = nuevoPartido(3), c = [nuevoCerebro(), nuevoCerebro()], z = azarCon(3); let q = NADIE;
        for (let i = 0; i < 900; i++) { q = [pensar(e, 0, "medio", c[0], z), pensar(e, 1, "medio", c[1], z)]; paso(e, q); }
        const t = empacar(e, q, [0, 41]), f = desempacar(t)!;
        expect(t.length).toBeLessThan(420); expect(f.acuses).toEqual([0, 41]); expect(f.entradas).toEqual(q); expect(f.estado.goles).toEqual(e.goles); expect(f.estado.t).toBe(e.t);
        expect(Math.abs(f.estado.bola.x - e.bola.x)).toBeLessThan(0.02); f.estado.barras.forEach((b, i) => { expect(Math.abs(b.y - e.barras[i].y)).toBeLessThan(0.02); expect(b.modo).toBe(e.barras[i].modo); });
        for (const malo of ["", "F", "F[]", "F{}", t.replace("[", "[1,"), t.replace(/^F\[\d+/, "F[1.5"), t.replace(/^F\[\d+/, "F[9999999999999"), "X" + t.slice(1)]) expect(desempacar(malo)).toBeNull();
        expect(desempacarEntradas("E[1]")).toBeNull();
        expect(desempacarEntradas(empacarEntradas(9, [{ y: 999, patea: true }]))!.lista.at(-1)).toEqual({ y: 100, patea: true });
    });

    test("quien se suma mueve sus barras al instante, y con demora y mensajes perdidos termina en el mismo partido", () => {
        const real = nuevoPartido(5), bot = nuevoCerebro(), z = azarCon(5), perder = azarCon(77), fila = new Fila(), yo = new Adelanto(1), DEMORA = 5;
        const ida: { en: number; t: string }[] = [], vuelta: { en: number; t: string }[] = []; let lejos = 0, muestras = 0;
        for (let k = 0; k < 60 * 40 && real.fase !== "fin"; k++) {
            yo.avanzar({ y: Math.round(90 * Math.sin(k / 23)), patea: k % 40 < 12 });
            if (perder() > 0.15) ida.push({ en: k + DEMORA, t: empacarEntradas(yo.numero, yo.ultimas) });
            for (const m of ida.filter((x) => x.en === k)) { const d = desempacarEntradas(m.t)!; fila.recibir(d.ultima, d.lista); }
            const q = [pensar(real, 0, "medio", bot, z), fila.tomar()];
            paso(real, q);
            if (k % 2 === 0 && perder() > 0.15) vuelta.push({ en: k + DEMORA, t: empacar(real, q, [0, fila.contada]) });
            for (const m of vuelta.filter((x) => x.en === k)) yo.corregir(desempacar(m.t)!);
            if (yo.estado?.fase === "juego" && real.fase === "juego" && k > 90) { muestras++; if (Math.abs(yo.estado.barras[4].y - real.barras[4].y) > 70) lejos++; }
        }
        expect(muestras).toBeGreaterThan(500); expect(lejos / muestras).toBeLessThan(0.05); expect(yo.oficial!.goles).toEqual(real.goles);
    });

    test("la misma partida con las mismas entradas da exactamente lo mismo", () => {
        const a = nuevoPartido(9), b = copiar(a), q = (k: number): Entrada[] => [{ y: (k * 7) % 200 - 100, patea: k % 33 < 9 }, { y: (k * 11) % 200 - 100, patea: k % 41 < 14 }];
        correr(a, 3000, q); correr(b, 3000, q); expect(b).toEqual(a);
    });
});
