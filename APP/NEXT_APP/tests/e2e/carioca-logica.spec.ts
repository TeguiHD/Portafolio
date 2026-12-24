import { expect, test } from "@playwright/test";
import { azarCon } from "@/modules/juegos/comun/azar";
import { llevas, pensar, type NivelBot } from "@/modules/juegos/carioca/bot";
import { acomodar, posicion } from "@/modules/juegos/carioca/lugares";
import { bajada, calza, CARTAS, ganadores, jugar, LARGO, nueva, puedePegar, puntos, repartir, RONDAS, siguienteRonda, suma, vale, type Jugada, type Mesa } from "@/modules/juegos/carioca/motor";
import { abrirMano, cerrarMano, claveCon, crearLlaves, desempacar, desempacarPedido, empacar, empacarPedido, mesaDe, publicar } from "@/modules/juegos/carioca/red";

/** La carioca sin página: reglas, bots, dónde va cada carta y lo que viaja por la sala. */
const COMODIN = 104, OTRO = 105;
/** Una carta por número (1 a 13) y pinta (0 a 3); el segundo mazo suma 52. */
const c = (v: number, p: number, mazo = 0) => mazo * 52 + p * 13 + v - 1;
const todas = (m: Mesa) => [...m.manos.flat(), ...m.mazo, ...m.pozo, ...m.juegos.flatMap((j) => j.cartas)];
const bien = (m: Mesa | string): Mesa => { if (typeof m === "string") throw new Error(m); return m; };
/** Una mesa con la mano que haga falta: lo demás se reparte entre el mazo y los rivales. */
function con(manos: number[][], ronda = 0, otros: Partial<Mesa> = {}): Mesa {
    const usadas = new Set([...manos.flat(), ...(otros.pozo ?? []), ...(otros.juegos ?? []).flatMap((j) => j.cartas)]), base = repartir(manos.length, ronda, 9, 0, manos.map(() => []), azarCon(3));
    return { ...base, turno: 0, pozo: [], manos, ...otros, mazo: Array.from({ length: CARTAS }, (_, i) => i).filter((k) => !usadas.has(k)) };
}

test("las cartas: 108, doce por persona, y lo que vale cada una al final", () => {
    for (const n of [2, 3, 4]) { const m = nueva(n, "completa", 0, azarCon(n)); expect(new Set(todas(m)).size).toBe(CARTAS); expect(m.manos.map((x) => x.length)).toEqual(Array(n).fill(12)); expect(m.pozo).toHaveLength(1); }
    expect([puntos(c(1, 0)), puntos(c(7, 2)), puntos(c(10, 1)), puntos(c(13, 3)), puntos(COMODIN)]).toEqual([20, 7, 10, 10, 30]);
    expect(RONDAS.map((r) => r.pide.reduce((a, k) => a + LARGO[k], 0))).toEqual([6, 7, 8, 9, 10, 11, 12, 12, 13]);
});

test("un trío y una escala: qué vale y qué no", () => {
    expect(vale("trio", [c(5, 0), c(5, 1), c(5, 0, 1)])).toBe(true); expect(vale("trio", [c(5, 0), c(5, 1), c(6, 2)])).toBe(false); expect(vale("trio", [c(5, 0), c(5, 1), COMODIN])).toBe(true);
    expect(vale("escala", [c(3, 2), c(4, 2), c(5, 2), c(6, 2)])).toBe(true); expect(vale("escala", [c(3, 2), c(4, 2), c(5, 1), c(6, 2)])).toBe(false);
    expect(vale("escala", [c(12, 1), c(13, 1), c(1, 1), c(2, 1)]), "da la vuelta por el as").toBe(true);
    expect(vale("escala", [c(3, 2), COMODIN, c(5, 2), c(6, 2)])).toBe(true); expect(vale("escala", [c(3, 2), COMODIN, OTRO, c(6, 2)]), "dos comodines juntos").toBe(false);
});

test("bajarse pide justo lo de la ronda, y un comodín por juego como mucho", () => {
    const mano = [c(5, 0), c(5, 1), c(5, 2), c(9, 0), c(9, 3), COMODIN, c(2, 1), c(13, 0)], m = con([mano, [c(8, 1)]], 0, { paso: "bota" });
    const j = bajada(RONDAS[0]!.pide, mano)!; expect(j).toHaveLength(2); const s = bien(jugar(m, { que: "baja", juegos: j }, azarCon(1)));
    expect(s.manos[0]!.sort((a, b) => a - b)).toEqual([c(13, 0), c(2, 1)].sort((a, b) => a - b)); expect(s.juegos).toHaveLength(2); expect(puedePegar(s, 0), "recién el turno siguiente").toBe(false);
    expect(typeof jugar(m, { que: "baja", juegos: [j[0]!] }, azarCon(1))).toBe("string");
    expect(typeof jugar(m, { que: "baja", juegos: [j[0]!, [c(9, 0), COMODIN, OTRO]] }, azarCon(1)), "cartas que no tiene").toBe("string");
    expect(bajada(["trio"], [c(4, 0), COMODIN, OTRO]), "dos comodines en un trío").toBeNull();
});

test("el turno: sacar, botar, y lo que no se puede", () => {
    const m = con([[c(5, 0), c(9, 1), COMODIN], [c(8, 1), c(3, 3)]], 0, { pozo: [c(10, 2)] });
    expect(typeof jugar(m, { que: "bota", carta: c(5, 0) }, azarCon(1)), "primero se saca").toBe("string");
    const p = bien(jugar(m, { que: "pozo" }, azarCon(1))); expect(p.manos[0]).toContain(c(10, 2)); expect(typeof jugar(p, { que: "pozo" }, azarCon(1))).toBe("string");
    expect(typeof jugar(p, { que: "bota", carta: c(10, 2) }, azarCon(1)), "la del pozo no vuelve en el mismo turno").toBe("string");
    expect(typeof jugar(p, { que: "bota", carta: COMODIN }, azarCon(1)), "el comodín no se bota").toBe("string");
    const q = bien(jugar(p, { que: "bota", carta: c(5, 0) }, azarCon(1))); expect(q.turno).toBe(1); expect(q.pozo.at(-1)).toBe(c(5, 0)); expect(q.paso).toBe("roba");
});

test("botar en la mesa: donde calza, por los dos lados, y al quedar sin cartas se cierra la ronda", () => {
    const trio = { clase: "trio" as const, de: 1, cartas: [c(5, 0), c(5, 1), c(5, 2)] }, esc = { clase: "escala" as const, de: 0, cartas: [c(3, 2), c(4, 2), c(5, 2, 1), c(6, 2)] };
    expect(calza(trio, c(5, 3))).toBeTruthy(); expect(calza(trio, c(6, 3))).toBeNull(); expect(calza(esc, c(2, 2))).toBe("antes"); expect(calza(esc, c(7, 2))).toBe("despues"); expect(calza(esc, c(7, 1))).toBeNull();
    const m = con([[c(5, 3), c(7, 2), c(12, 0)], [c(13, 0), c(1, 1), OTRO]], 1, { paso: "bota", juegos: [trio, esc], bajo: [0, 0], vuelta: 2 });
    const a = bien(jugar(m, { que: "pega", carta: c(5, 3), juego: 0 }, azarCon(1))), b = bien(jugar(a, { que: "pega", carta: c(7, 2), juego: 1 }, azarCon(1))); expect(b.juegos[1]!.cartas.at(-1)).toBe(c(7, 2)); expect(typeof jugar(b, { que: "pega", carta: c(12, 0), juego: 0 }, azarCon(1))).toBe("string");
    const f = bien(jugar(b, { que: "bota", carta: c(12, 0) }, azarCon(1))); expect(f.paso).toBe("ronda"); expect(f.gano).toBe(0); expect(f.cuentas).toEqual([[0], [suma([c(13, 0), c(1, 1), OTRO])]]); expect(f.cuentas[1]).toEqual([60]);
    const s = siguienteRonda(f, azarCon(2)); expect(s.ronda).toBe(2); expect(s.parte).toBe(1); expect(s.manos.map((x) => x.length)).toEqual([12, 12]);
});

test("siempre hay algo que botar: si no queda otra, sale la del pozo o un comodín", () => {
    const abajo = { paso: "bota" as const, bajo: [0, -1], vuelta: 3 };
    const solo = con([[COMODIN, OTRO], [c(3, 1)]], 0, abajo); expect(bien(jugar(solo, { que: "bota", carta: OTRO }, azarCon(1))).manos[0]).toEqual([COMODIN]);
    const pozo = con([[COMODIN, c(7, 1)], [c(3, 1)]], 0, { ...abajo, robada: c(7, 1), delPozo: true }); expect(typeof jugar(pozo, { que: "bota", carta: COMODIN }, azarCon(1))).toBe("string"); expect(bien(jugar(pozo, { que: "bota", carta: c(7, 1) }, azarCon(1))).turno).toBe(1);
    // Partidas enteras de a cuatro: aquí aparecían las manos con puros comodines.
    for (let s = 1; s <= 60; s++) { const azar = azarCon(s); let m = nueva(4, "media", 0, azar); for (let i = 0; i < 6000 && m.paso !== "fin"; i++) m = m.paso === "ronda" ? siguienteRonda(m, azar) : bien(jugar(m, pensar(m, "medio", azar), azar)); expect(m.paso, `semilla ${s}`).toBe("fin"); }
});

test("gana quien junta menos, y con empate, quien cerró más rondas", () => {
    expect(ganadores({ cuentas: [[10, 0], [0, 40]] })).toEqual([0]); expect(ganadores({ cuentas: [[5, 5], [0, 10]] })).toEqual([1]); expect(ganadores({ cuentas: [[0, 10], [10, 0]] })).toEqual([0, 1]);
});

for (const niveles of [["facil", "dificil"], ["medio", "medio", "dificil"], ["facil", "medio", "dificil", "facil"]] as NivelBot[][]) test(`partida entera entre bots (${niveles.join(", ")}): nunca hacen una jugada inválida ni se pierde una carta`, () => {
    const azar = azarCon(niveles.length * 71); let m = nueva(niveles.length, "completa", 0, azar), pasos = 0; const rondas: number[] = [];
    while (m.paso !== "fin" && pasos++ < 9000) {
        if (m.paso === "ronda") { rondas.push(m.gano); m = siguienteRonda(m, azar); continue; }
        m = bien(jugar(m, pensar(m, niveles[m.turno]!, azar), azar)); if (pasos % 9 === 0) { const t = todas(m); if (t.length !== CARTAS || new Set(t).size !== CARTAS) throw new Error("se perdió una carta"); }
    }
    expect(m.paso).toBe("fin"); expect(m.cuentas.every((x) => x.length === 9)).toBe(true); expect(rondas.filter((g) => g >= 0).length, "casi todas las rondas tienen ganador").toBeGreaterThanOrEqual(7);
});

test("los puntos de avance llegan completos justo cuando la mano ya alcanza", () => {
    const azar = azarCon(9); let listas = 0;
    for (let k = 0; k < 160; k++) { const r = RONDAS[k % 6]!.pide, m = repartir(2, k % 6, 9, 0, [[], []], azar), mano = [...m.manos[0]!, ...m.mazo.slice(0, 8)], g = llevas(r, mano), lista = !!bajada(r, mano); listas += Number(lista); expect(g).toHaveLength(r.length); expect(g.every((x, i) => x >= LARGO[r[i]!]), `${r.join()} con ${mano.join()}`).toBe(lista); }
    expect(listas).toBeGreaterThan(20);
});

test("ninguna carta se sale de la mesa, de un reloj a un televisor", () => {
    const fuera: string[] = [], azar = azarCon(5);
    for (const [W, H, abajo] of [[280, 420, 140], [320, 568, 142], [390, 844, 150], [844, 390, 60], [768, 1024, 130], [1024, 600, 116], [1440, 900, 116], [1920, 1080, 150], [3840, 2160, 170]] as const) for (const n of [1, 5, 13, 16]) for (const cuantos of [0, 4, 9, 14]) {
        const arriba = W < 640 ? 54 : 66, m = nueva(4, "completa", 0, azar), cs = [...m.manos.flat(), ...m.mazo], mano = cs.slice(0, n), juegos = Array.from({ length: cuantos }, (_, j) => ({ clase: "escala" as const, cartas: cs.slice(20 + j * 5, 25 + j * 5) }));
        const p = acomodar({ W, H, arriba, abajo, mano, pozo: [cs[18]!, cs[19]!], juegos, elegidas: new Set([mano[0]!]), rivales: 3 });
        for (const [k, l] of p.cartas) { const a = (p.w * l.s) / 2, h = (p.h * l.s) / 2; if (l.x - a < -1 || l.x + a > W + 1 || l.y - h < arriba - 26 || l.y + h > H - abajo + 8) fuera.push(`${W}×${H} mano ${n} juegos ${cuantos}: carta ${k} (${l.donde}) en ${l.x.toFixed()},${l.y.toFixed()}`); }
        // En la mano siempre queda a la vista el número de cada carta.
        if (n > 1 && p.paso < 15) fuera.push(`${W}×${H}: ${p.paso.toFixed(1)} px entre cartas`);
        mano.forEach((v, i) => { const l = p.cartas.get(v)!; if (i && posicion(p, W, n, l.x, l.y) !== i) fuera.push(`${W}×${H}: la posición ${i} se lee como ${posicion(p, W, n, l.x, l.y)}`); });
    }
    expect(fuera.slice(0, 12)).toEqual([]);
});

test("por enlace: la mesa va y vuelve entera, sin las manos ajenas, y lo malformado se ignora", () => {
    const azar = azarCon(12); let m = nueva(4, "completa", 1, azar), largo = 0;
    for (let i = 0; i < 700 && m.paso !== "fin"; i++) {
        m = m.paso === "ronda" ? siguienteRonda(m, azar) : bien(jugar(m, pensar(m, "medio", azar), azar));
        const t = empacar(publicar(m, { n: i, partida: 7, asientos: [0, 2, 3, 5], suple: [2], llave: "A".repeat(88), manos: ["", "B".repeat(60), "C".repeat(60), "D".repeat(60)] })); largo = Math.max(largo, t.length); const p = desempacar(t)!; expect(p, t.slice(0, 200)).not.toBeNull();
        const v = mesaDe(p, 1, m.manos[1]!); expect([v.paso, v.turno, v.juegos, v.cuentas, v.pozo.at(-1), v.pozo.length, v.mazo.length, v.manos.map((x) => x.length)]).toEqual([m.paso, m.turno, m.juegos, m.cuentas, m.pozo.at(-1), m.pozo.length, m.mazo.length, m.manos.map((x) => x.length)]);
        // Con la ronda andando, de los demás solo se sabe cuántas cartas tienen.
        if (m.paso === "roba" || m.paso === "bota") { expect(p.abiertas).toBeNull(); expect(v.manos.every((x, q) => q === 1 || x.every((k) => k === -1))).toBe(true); }
    }
    expect(largo).toBeLessThan(4096);
    for (const t of ["", "E", "E[]", "E{}", "Enull", `E${JSON.stringify(Array(24).fill(1))}`, "J[1,2,\"bota\",500]", "x".repeat(5000)]) { expect(desempacar(t)).toBeNull(); expect(desempacarPedido(t)).toBeNull(); }
    for (const jugada of [{ que: "mazo" }, { que: "pozo" }, { que: "bota", carta: 44 }, { que: "pega", carta: 3, juego: 2 }, { que: "baja", juegos: [[1, 2, 3], [4, 5, 6]] }] as Jugada[]) expect(desempacarPedido(empacarPedido({ partida: 9, n: 31, jugada }))).toEqual({ partida: 9, n: 31, jugada });
});

test("la mano viaja cifrada: la abre su dueño, no otra persona ni con otro número de jugada", async () => {
    const [sala, ana, beto] = await Promise.all([crearLlaves(), crearLlaves(), crearLlaves()]), mano = [3, 17, 51, 104], t = await cerrarMano((await claveCon(sala.privada, ana.publica))!, mano, 8);
    const deAna = (await claveCon(ana.privada, sala.publica))!, deBeto = (await claveCon(beto.privada, sala.publica))!;
    expect(await abrirMano(deAna, t, 8)).toEqual(mano); expect(await abrirMano(deBeto, t, 8)).toBeNull(); expect(await abrirMano(deAna, t, 9)).toBeNull(); expect(await claveCon(ana.privada, "no es una llave")).toBeNull();
});
