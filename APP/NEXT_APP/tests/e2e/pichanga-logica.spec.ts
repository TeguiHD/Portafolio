import { expect, test } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { leerCodigo, nuevoCodigo } from "../../src/modules/juegos/comun/sala";
import { nuevoCerebro, pensar, type NivelBot } from "../../src/modules/juegos/pichanga/bot";
import { ALTO, ANCHO, ARCO, AUTO, copiar, DURACION, ESQUINA, FONDO, GOLES_GANA, nuevoPartido, paso, QUIETO, R_BALON, R_JUGADOR, reloj, type Entrada, type Estado, type Suceso } from "../../src/modules/juegos/pichanga/motor";
import { Adelanto, desempacar, desempacarEntradas, empacar, empacarEntradas, Fila } from "../../src/modules/juegos/pichanga/red";

const NADIE: Entrada[] = [QUIETO, QUIETO, QUIETO, QUIETO];
const correr = (e: Estado, n: number, entradas: (t: number) => Entrada[] = () => NADIE) => { const s: Suceso[] = []; for (let i = 0; i < n; i++) s.push(...paso(e, entradas(i))); return s; };
/** Un partido ya en juego, sin colectivo y con todos lejos del balón. */
function enJuego() { const e = nuevoPartido(7); correr(e, 61); e.proximoAuto = 1e9; e.jugadores.forEach((j, i) => { j.x = i % 2 ? 860 : 40; j.y = i < 2 ? 90 : 410; j.vx = j.vy = 0; }); return e; }

test.describe("pichanga: reglas", () => {
    test("parte con un saque, y el reloj corre solo mientras se juega", () => {
        const e = nuevoPartido(1);
        expect(reloj(e)).toBe("2:00");
        expect(correr(e, 59).length).toBe(0); expect(e.reloj).toBe(DURACION);
        expect(correr(e, 1)).toEqual([{ que: "saque" }]);
        correr(e, 60); expect(reloj(e)).toBe("1:59");
    });

    test("cargar más patea más fuerte, y sale hacia donde se mira", () => {
        const tiro = (pasos: number) => {
            const e = enJuego(); Object.assign(e.jugadores[0], { x: 420, y: 250, mx: 1, my: 0 }); Object.assign(e.balon, { x: 420 + R_JUGADOR + R_BALON + 2, y: 250, vx: 0, vy: 0 });
            const s = correr(e, pasos + 1, (t) => [{ ...QUIETO, patea: t < pasos }, QUIETO, QUIETO, QUIETO]);
            expect(s.filter((x) => x.que === "patada")).toHaveLength(1); expect(Math.abs(e.balon.vy)).toBeLessThan(0.2);
            return e.balon.vx;
        };
        expect(tiro(30)).toBeGreaterThan(tiro(2) + 3);
    });

    test("un balón que entra es gol del que ataca hacia ese lado, y saca el que lo recibió", () => {
        const e = enJuego(); Object.assign(e.balon, { x: 880, y: 250, vx: 9, vy: 0 }); e.toco = 0;
        const s = correr(e, 12);
        expect(s.find((x) => x.que === "gol")).toEqual({ que: "gol", equipo: 0, quien: 0, propio: false }); expect(e.goles).toEqual([1, 0]);
        correr(e, 130); expect(e.fase).toBe("saque");
        expect(Math.abs(e.jugadores[1].x - ANCHO / 2)).toBeLessThan(60); expect(Math.abs(e.jugadores[0].x - ANCHO / 2)).toBeGreaterThan(100);
    });

    test("termina a los cinco goles; empatados al final, el que hace el gol gana", () => {
        const e = enJuego(); e.goles = [GOLES_GANA - 1, 0]; Object.assign(e.balon, { x: 880, y: 250, vx: 9, vy: 0 });
        expect(correr(e, 160).at(-1)).toEqual({ que: "fin", gana: 0 });
        const o = enJuego(); o.goles = [2, 2]; o.reloj = 1;
        expect(correr(o, 1)).toContainEqual({ que: "oro" }); expect(o.fase).toBe("juego");
        Object.assign(o.balon, { x: 20, y: 250, vx: -9, vy: 0 });
        expect(correr(o, 170).at(-1)).toEqual({ que: "fin", gana: 1 });
    });

    test("el colectivo avisa antes de pasar, aparta a quien esté en su carril y sigue", () => {
        const e = enJuego(); e.proximoAuto = e.t + 1; Object.assign(e.jugadores[0], { x: 450, y: AUTO.carriles[0] }); Object.assign(e.jugadores[2], { x: 450, y: AUTO.carriles[1] });
        expect(correr(e, 1)).toEqual([{ que: "aviso" }]);
        const a = e.auto!, carril = AUTO.carriles[a.carril];
        correr(e, AUTO.aviso); expect(Math.abs(a.x - ANCHO / 2)).toBeGreaterThan(600);
        let encima = 0; // Se cuenta y se comprueba al final: un expect por paso haría lenta la prueba.
        for (let i = 0; i < 240 && e.auto; i++) { paso(e, NADIE); if (e.auto) for (const j of e.jugadores) if (Math.abs(j.x - e.auto.x) < AUTO.largo / 2 - 4 && Math.abs(j.y - carril) < AUTO.ancho / 2 - 4) encima++; }
        expect(encima).toBe(0);
        expect(e.auto).toBeNull();
    });

    test("nada se sale de la cancha ni se queda pegado, con cualquier semilla y nivel", () => {
        for (const [s, a, b] of [[11, "facil", "dificil"], [12, "medio", "medio"], [13, "dificil", "dificil"], [14, "facil", "facil"]] as [number, NivelBot, NivelBot][]) {
            const e = nuevoPartido(s), c = NADIE.map(nuevoCerebro), z = azarCon(s); let n = 0, quieto = 0, peor = 0, fuera = 0;
            while (e.fase !== "fin" && n++ < 60 * 300) {
                paso(e, NADIE.map((_, i) => pensar(e, i, i % 2 ? b : a, c[i], z)));
                for (const [o, r] of [[e.balon, R_BALON], ...e.jugadores.map((j) => [j, R_JUGADOR] as const)] as const) {
                    if (!(o.x > -FONDO - 14 && o.x < ANCHO + FONDO + 14 && o.y > r - 14 && o.y < ALTO - r + 14)) fuera++;
                    if (o.x < -r && !(o.y > ARCO[0] - 8 && o.y < ARCO[1] + 8)) fuera++;
                }
                quieto = e.fase === "juego" && Math.abs(e.balon.vx) + Math.abs(e.balon.vy) < 0.2 ? quieto + 1 : 0; peor = Math.max(peor, quieto);
            }
            expect(e.fase).toBe("fin"); expect(fuera).toBe(0); expect(peor).toBeLessThan(60 * 5);
        }
    });

    test("un nivel mejor gana casi siempre", () => {
        let gana = 0;
        for (let s = 1; s <= 12; s++) { const e = nuevoPartido(s), c = NADIE.map(nuevoCerebro), z = azarCon(s + 500); let n = 0; while (e.fase !== "fin" && n++ < 20000) paso(e, NADIE.map((_, i) => pensar(e, i, i % 2 ? "facil" : "dificil", c[i], z))); if (e.goles[0] > e.goles[1]) gana++; }
        expect(gana).toBeGreaterThanOrEqual(10);
    });

    test("en una esquina el balón rebota en diagonal", () => {
        const e = enJuego(); Object.assign(e.balon, { x: 60, y: 60, vx: -8, vy: -8 }); correr(e, 12);
        expect(e.balon.vx).toBeGreaterThan(0); expect(e.balon.vy).toBeGreaterThan(0); expect(e.balon.x + e.balon.y).toBeGreaterThan(ESQUINA);
    });
});

test.describe("pichanga: por enlace", () => {
    test("una foto del estado viaja completa y lo mal formado se descarta", () => {
        const e = nuevoPartido(3), c = NADIE.map(nuevoCerebro), z = azarCon(3); let entradas = NADIE;
        for (let i = 0; i < 1500; i++) { entradas = NADIE.map((_, k) => pensar(e, k, "medio", c[k], z)); paso(e, entradas); }
        const t = empacar(e, entradas, [0, 41, 0, 7]), f = desempacar(t)!;
        expect(t.length).toBeLessThan(420); expect(f.acuses).toEqual([0, 41, 0, 7]); expect(f.entradas).toEqual(entradas);
        expect(f.estado.goles).toEqual(e.goles); expect(f.estado.t).toBe(e.t); expect(Math.abs(f.estado.balon.x - e.balon.x)).toBeLessThan(0.02);
        for (const malo of ["", "F", "F[]", "F{}", t.replace("[", "[1,"), t.replace(/^F\[\d+/, "F[1.5"), t.replace(/^F\[\d+/, "F[9999999999999"), "X" + t.slice(1)]) expect(desempacar(malo)).toBeNull();
        expect(desempacarEntradas("E[1]")).toBeNull();
        expect(desempacarEntradas(empacarEntradas(9, [{ x: 999, y: -5, patea: true, pica: false }]))!.lista.at(-1)).toEqual({ x: 100, y: -5, patea: true, pica: false });
    });

    test("quien se suma ve lo suyo al instante, y con demora y mensajes perdidos termina donde el partido dice", () => {
        const real = nuevoPartido(5), bots = NADIE.map(nuevoCerebro), z = azarCon(5), perder = azarCon(77), fila = new Fila(), yo = new Adelanto(1), DEMORA = 5;
        const ida: { en: number; t: string }[] = [], vuelta: { en: number; t: string }[] = []; let maxSalto = 0, lejos = 0, muestras = 0;
        for (let k = 0; k < 60 * 40 && real.fase !== "fin"; k++) {
            const mia: Entrada = { x: Math.floor(k / 50) % 2 ? 80 : -90, y: Math.floor(k / 35) % 2 ? 70 : -60, patea: k % 40 < 12, pica: k % 200 === 0 };
            const antes = yo.estado && copiar(yo.estado); yo.avanzar(mia);
            if (antes && yo.estado) maxSalto = Math.max(maxSalto, Math.abs(yo.estado.jugadores[1].x - antes.jugadores[1].x));
            if (perder() > 0.15) ida.push({ en: k + DEMORA, t: empacarEntradas(yo.numero, yo.ultimas) });
            for (const m of ida.filter((x) => x.en === k)) { const d = desempacarEntradas(m.t)!; fila.recibir(d.ultima, d.lista); }
            const entradas = NADIE.map((_, i) => (i === 1 ? fila.tomar() : pensar(real, i, "medio", bots[i], z)));
            paso(real, entradas);
            if (k % 2 === 0 && perder() > 0.15) vuelta.push({ en: k + DEMORA, t: empacar(real, entradas, [0, fila.contada, 0, 0]) });
            for (const m of vuelta.filter((x) => x.en === k)) yo.corregir(desempacar(m.t)!);
            if (yo.estado && yo.estado.fase === "juego" && real.fase === "juego") { muestras++; if (Math.hypot(yo.estado.jugadores[1].x - real.jugadores[1].x, yo.estado.jugadores[1].y - real.jugadores[1].y) > 70) lejos++; }
        }
        expect(muestras).toBeGreaterThan(600); expect(maxSalto).toBeLessThan(420); expect(lejos / muestras).toBeLessThan(0.05);
        expect(yo.estado!.goles).toEqual(real.goles);
    });

    test("el código se lee escrito, pegado o como enlace", () => {
        const c = nuevoCodigo();
        expect(leerCodigo(c.toLowerCase())).toBe(c); expect(leerCodigo(` ${c.slice(0, 3)}-${c.slice(3)} `)).toBe(c); expect(leerCodigo(`https://devnico.cl/juegos/pichanga?sala=${c}`)).toBe(c);
        for (const malo of ["", "ABC", "ABCDE1", "ABCDEFG", "<b>x</b>"]) expect(leerCodigo(malo)).toBeNull();
    });
});
