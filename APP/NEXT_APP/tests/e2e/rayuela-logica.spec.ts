import { expect, test } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { pensar, type NivelBot } from "../../src/modules/juegos/rayuela/bot";
import { apuntar, contar, corre, destino, DISTANCIA, enCancha, falta, fuerzaPara, greda, LADO, META, nuevo, quema, R, seguir, simular, TIROS, type Altura, type Juego, type Tejo } from "../../src/modules/juegos/rayuela/motor";
import { desempacarApunte, desempacarJuego, desempacarTiro, empacarApunte, empacarJuego, empacarTiro, redondear, vale } from "../../src/modules/juegos/rayuela/red";

const en = (de: 0 | 1, y: number, x = 0, donde: Tejo["donde"] = "greda"): Tejo => ({ de, x, y: DISTANCIA + y, z: 0.2, vx: 0, vy: 0, vz: 0, donde });
const jugar = (a: NivelBot, b: NivelBot, semilla: number) => { const azar = azarCon(semilla); let j = nuevo((semilla % 2) as 0 | 1); while (j.gana === null && j.tiros < 400) j = seguir(j, simular(enCancha(j), j.turno, pensar(j, j.turno ? b : a, azar).v)).juego; return j; };

test("con cualquier altura de tiro, el tejo se queda donde se apunta", () => {
    for (const altura of Object.keys(TIROS) as Altura[]) {
        const [t] = simular([], 0, apuntar(0, fuerzaPara(DISTANCIA), altura)), [corto] = simular([], 0, apuntar(-0.4, fuerzaPara(DISTANCIA - 0.2), altura));
        expect(corto!.y, altura).toBeCloseTo(DISTANCIA - 0.2, 1); expect(Math.abs(corto!.x - destino(-0.4, 0).x), altura).toBeLessThan(0.03);
        expect(t!.donde, altura).toBe("greda"); expect(Math.abs(t!.y - DISTANCIA), altura).toBeLessThan(0.02); expect(quema(t!), altura).toBe(true);
        expect(Math.abs(t!.x), altura).toBeLessThan(0.03);
    }
    // Rasante corre más que globo: por eso empuja.
    expect(corre("rasante")).toBeGreaterThan(corre("globo") * 2);
});

test("corto queda en la tierra, largo lo ataja la tabla y muy al lado no cuenta", () => {
    expect(simular([], 0, apuntar(0, 0, "normal"))[0]!.donde).toBe("tierra");
    const largo = simular([], 0, apuntar(0, fuerzaPara(DISTANCIA + LADO + 0.2), "normal"))[0]!;
    expect(largo.donde).toBe("greda"); expect(largo.y).toBeGreaterThan(DISTANCIA + LADO - 0.35);
    expect(simular([], 0, apuntar(1, fuerzaPara(DISTANCIA), "normal"))[0]!.donde).toBe("tierra");
});

test("un tejo rasante empuja al que está en la lienza, y nunca quedan encimados", () => {
    const azar = azarCon(5);
    const [ajeno] = simular([en(1, 0)], 0, apuntar(0, fuerzaPara(DISTANCIA + 0.08), "rasante"));
    expect(quema(ajeno!)).toBe(false); expect(ajeno!.y).toBeGreaterThan(DISTANCIA + R);
    for (let i = 0; i < 60; i++) {
        let t: Tejo[] = []; for (let k = 0; k < 4; k++) t = simular(t, (k % 2) as 0 | 1, apuntar((azar() - 0.5) * 0.4, fuerzaPara(DISTANCIA - 0.25 + azar() * 0.3), (["rasante", "normal", "globo"] as const)[Math.floor(azar() * 3)]!));
        for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) if (t[a]!.donde === t[b]!.donde) expect(Math.hypot(t[a]!.x - t[b]!.x, t[a]!.y - t[b]!.y)).toBeGreaterThan(2 * R - 0.004);
        for (const x of t) if (x.donde === "greda") { expect(Math.abs(x.x)).toBeLessThanOrEqual(LADO); expect(x.z).toBeCloseTo(greda(x.y) + 0.0225, 3); }
    }
});

test("cada quemada vale dos; sin quemadas, un punto para el más cercano", () => {
    expect(contar([en(0, 0.02), en(1, -0.03), en(0, 0.3), en(1, 0.04)]).suma).toEqual([2, 4]);
    expect(contar([en(0, 0.2), en(1, -0.15), en(0, 0.3), en(1, 0.4)])).toMatchObject({ suma: [0, 1], cerca: 1 });
    // El de afuera no compite, aunque esté a la altura de la lienza.
    expect(contar([en(0, 0, 0.9, "tierra"), en(1, 0.3), en(0, 0, 0.8, "tierra"), en(1, 0.4)]).suma).toEqual([0, 1]);
    expect(contar([en(0, 0.2), en(1, -0.2)]).suma).toEqual([0, 0]);
    expect(falta(en(0, R))).toBeCloseTo(0, 9);
});

test("dos tejos por persona, abre quien ganó la mano y se gana con ocho y ventaja", () => {
    let j: Juego = nuevo(0); const orden: number[] = [];
    for (let k = 0; k < 4; k++) { orden.push(j.turno); j = seguir(j, [...enCancha(j), en(j.turno, j.turno ? 0.01 * k : 0.3)]).juego; }
    expect(orden).toEqual([0, 1, 0, 1]); expect(j).toMatchObject({ puntos: [0, 4], turno: 1, mano: 2, tiros: 4, gana: null }); expect(enCancha(j)).toEqual([]);
    const final = (puntos: [number, number], tejos: Tejo[]) => seguir({ ...nuevo(), puntos, tejos: tejos.slice(0, 3) }, tejos).juego;
    expect(final([META - 2, 3], [en(0, 0), en(1, 0.2), en(0, 0.3), en(1, 0.4)]).gana).toBe(0);
    expect(final([6, 6], [en(0, 0), en(1, 0), en(0, 0.3), en(1, 0.4)])).toMatchObject({ gana: null, puntos: [8, 8] });
});

test("los niveles del bot se notan y todos los partidos terminan", () => {
    const gana = (a: NivelBot, b: NivelBot) => { let n = 0; for (let s = 1; s <= 40; s++) { const j = jugar(a, b, s); expect(j.gana).not.toBeNull(); if (j.gana === 0) n++; } return n; };
    expect(gana("medio", "facil")).toBeGreaterThan(24); expect(gana("dificil", "medio")).toBeGreaterThan(24); expect(gana("dificil", "facil")).toBeGreaterThan(33);
});

test("por enlace todo se valida y vuelve igual", () => {
    const azar = azarCon(9); let j = nuevo(1); for (let k = 0; k < 6; k++) j = redondear(seguir(j, simular(enCancha(j), j.turno, pensar(j, "medio", azar).v)).juego);
    expect(desempacarJuego(empacarJuego(7, j))).toEqual({ partido: 7, juego: j });
    const v = apuntar(0.1, 0.5, "globo"), e = { partido: 7, numero: j.tiros, v }; expect(desempacarTiro(empacarTiro(e))).toEqual(e); expect(vale(j, 7, e, j.turno)).toBe(true); expect(vale(j, 7, { ...e, numero: 0 }, j.turno)).toBe(false);
    for (const lado of [-1, 0, 1]) for (const f of [0, 1]) for (const a of Object.keys(TIROS) as Altura[]) expect(desempacarTiro(empacarTiro({ ...e, v: apuntar(lado, f, a) }))).not.toBeNull();
    for (const mal of ["", "T[1,2]", 'T[1,2,"a",4,5]', "T[1,2,0,99,5]", "S[]", "S[1,2,0,0,1,0,0,0,0,0,900000,14000000,1]", "S[1,2,3,0,1,0,0,0]", "A[1,2,5,0]", `T${"9".repeat(900)}`]) expect(desempacarTiro(mal) ?? desempacarJuego(mal) ?? desempacarApunte(mal)).toBeNull();
    expect(desempacarApunte(empacarApunte({ partido: 1, numero: 2, lado: 0.1234, fuerza: 0.5 }))).toEqual({ partido: 1, numero: 2, lado: 0.123, fuerza: 0.5 });
});
