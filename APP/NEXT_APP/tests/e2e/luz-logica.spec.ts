import { expect, test } from "@playwright/test";
import { APARATOS, armar, armarManual, cableCorrecto, CASAS, CASTIGO, hojasDe, jugar, listo, nuevaPartida, PALABRAS, pasar, seguir, subenDe, tiempoDe, turnoDe, VOLTAJES, type Partida } from "../../src/modules/juegos/luz/motor";
import { desempacar, desempacarSenal, desempacarToque, empacar, empacarSenal, empacarToque, type Foto } from "../../src/modules/juegos/luz/red";
import { solucion } from "./luz-solucion";

const resolver = (p: Partida): Partida => {
    const { manual, tablero } = armar(p);
    tablero.modulos.forEach((m, i) => { for (const c of solucion(m, tablero, manual)) { const r = jugar(p, tablero, manual, i, c); if (r.efecto !== "bien") throw new Error(`${m.tipo} no salió con la semilla ${p.semilla}, casa ${p.casa}`); p = r.p; } });
    return p;
};

test("con el manual en la mano, toda casa se puede resolver, y la misma semilla arma lo mismo en cada equipo", () => {
    for (let s = 1; s <= 400; s++) {
        let p = nuevaPartida(s * 7919, "normal");
        for (let c = 0; c < CASAS.length; c++) {
            if (s <= 20) expect(armar(p)).toEqual(armar({ ...p }));
            p = resolver(pasar(p, 1000));
            if (p.fase !== (c === CASAS.length - 1 ? "fin" : "casa")) throw new Error(`la casa ${c} no terminó con la semilla ${p.semilla}`);
            if (p.fase === "casa") p = seguir(p);
        }
        if (p.chispas || p.usado !== 5000) throw new Error(`cuentas malas con la semilla ${p.semilla}`);
    }
});

test("cada tablero tiene una sola respuesta y el manual no se contradice", () => {
    const mal: string[] = [], cuida = (bien: boolean, que: string) => { if (!bien) mal.push(que); };
    for (let s = 1; s <= 300; s++) {
        const manual = armarManual(s), citas = Object.entries(manual.citofono);
        cuida([...citas.map(([a]) => a)].sort().join() === [...PALABRAS].sort().join() && citas.every(([a, b]) => a !== b), `${s}: citófono`);
        cuida(new Set(manual.testigo.map((t) => t.destellos.join(""))).size === VOLTAJES.length, `${s}: destellos repetidos`);
        cuida(manual.cables.at(-1)!.si === "resto", `${s}: cables sin última regla`);
        cuida(APARATOS.some((a) => manual.tapones[a][0] !== manual.tapones[a][1]), `${s}: el medidor no cambia nada`);
        for (let casa = 0; casa < CASAS.length; casa++) {
            const { tablero: t } = armar({ semilla: s, casa, intento: s % 3 }, manual);
            for (const m of t.modulos) {
                cuida(!listo(m, 0, t, manual), `${s}/${casa}: ${m.tipo} parte resuelto`);
                if (m.tipo === "citofono") cuida(m.etapas.every((e) => new Set(e.botones).size === 6 && e.botones.includes(manual.citofono[e.pantalla]!)), `${s}/${casa}: botones`);
                if (m.tipo === "simbolos") cuida(new Set(m.signos).size === 4, `${s}/${casa}: signos repetidos`);
                if (m.tipo === "cables") cuida(cableCorrecto(manual.cables, m.colores, t.par) < m.colores.length, `${s}/${casa}: cable que no existe`);
            }
        }
    }
    expect(mal).toEqual([]);
});

test("los cables siguen la primera regla que se cumple", () => {
    const reglas = [{ si: "varios", color: "rojo" }, { si: "ninguno", color: "azul", corta: 1 }, { si: "ultimo", color: "verde", corta: 0 }, { si: "par", corta: 2 }, { si: "resto", corta: 3 }] as const;
    expect(cableCorrecto(reglas, ["rojo", "blanco", "rojo", "negro"], true)).toBe(2);
    expect(cableCorrecto(reglas, ["rojo", "blanco", "negro", "verde"], true)).toBe(1);
    expect(cableCorrecto(reglas, ["azul", "blanco", "negro", "verde"], true)).toBe(0);
    expect(cableCorrecto(reglas, ["azul", "blanco", "verde", "negro"], true)).toBe(2);
    expect(cableCorrecto(reglas, ["azul", "blanco", "verde", "negro"], false)).toBe(3);
});

test("equivocarse cuesta tiempo y no deshace lo hecho; sin tiempo, la misma casa vuelve con otro tablero", () => {
    let p = nuevaPartida(99, "normal"); const { manual, tablero: t } = armar(p), m = t.modulos[0]!;
    if (m.tipo !== "tapones") throw new Error("la primera casa parte con los tapones");
    const suben = subenDe(manual, m.aparatos, t.par), bien = m.aparatos.findIndex((_, i) => (suben >> i) & 1), mal = m.aparatos.findIndex((_, i) => !((suben >> i) & 1));
    p = jugar(p, t, manual, 0, bien).p; const antes = p;
    const r = jugar(p, t, manual, 0, mal); expect(r.efecto).toBe("chispa"); p = r.p;
    expect(p.avance).toEqual(antes.avance); expect(p.queda).toBe(antes.queda - CASTIGO); expect(p.chispas).toBe(1);
    expect(jugar(p, t, manual, 0, bien).efecto).toBe("nada");
    for (const [a, b] of [[0, 99], [9, 0], [0, -1], [0, 1.5]] as const) expect(jugar(p, t, manual, a, b)).toEqual({ p, efecto: "nada" });
    p = pasar(p, 1e6); expect(p.fase).toBe("tiempo"); expect(jugar(p, t, manual, 0, bien).efecto).toBe("nada");
    p = seguir(p); expect([p.casa, p.intento, p.fase, p.queda]).toEqual([0, 1, "jugando", tiempoDe(0, "normal")]);
    expect(armar(p, manual).tablero).not.toEqual(t);
});

test("el tablero pasa de mano en mano y entre los demás se reparten todas las hojas", () => {
    for (const gente of [[0, 1], [3, 0, 1], [0, 1, 2, 3]]) {
        expect(new Set(CASAS.map((_, c) => turnoDe(gente, c, 0)))).toEqual(new Set(gente));
        expect(turnoDe(gente, 0, 1)).not.toBe(turnoDe(gente, 0, 0));
        CASAS.forEach((tipos, c) => { const t = turnoDe(gente, c, 0), h = hojasDe(gente, t, c); expect(h.has(t)).toBe(false); expect(h.size).toBe(gente.length - 1); expect([...h.values()].flat().sort()).toEqual([...tipos].sort()); });
    }
    expect(hojasDe([0], 0, 2).get(0)).toEqual([...CASAS[2]!]);
});

test("los mensajes vuelven iguales y lo mal formado se ignora", () => {
    const f: Foto = { ...pasar(nuevaPartida(4294967295, "calma"), 1234), n: 41, vez: 2, gente: [0, 2], tablero: 2, visto: 7, de: 2, suceso: 9, chispa: true };
    expect(desempacar(empacar(f))).toEqual(f);
    const toque = { vez: 1, casa: 2, intento: 0, id: 5, modulo: 1, cual: 3 }, senal = { id: 3, de: 1, cual: 2 };
    expect(desempacarToque(empacarToque(toque))).toEqual(toque); expect(desempacarSenal(empacarSenal(senal))).toEqual(senal);
    const a = JSON.parse(empacar(f).slice(1)) as unknown[];
    for (const [i, malo] of [[0, -1], [2, -1], [3, 9], [4, 5], [7, [0]], [7, [0, 999]], [11, []], [11, [0, 0]], [11, [0, 1, 2, 3, 4]], [12, 1], [8, 1.5], [16, 2]] as const) expect(desempacar(`E${JSON.stringify(a.map((x, j) => (j === i ? malo : x)))}`), `${i}`).toBeNull();
    for (const t of ["", "E", "E{}", "Enull", "E[1]", `E${"[".repeat(500)}`, "T[1,2,3]", "T[1,9,0,1,0,0]", "S[1,1,99]", "x"]) { expect(desempacar(t)).toBeNull(); expect(desempacarToque(t)).toBeNull(); expect(desempacarSenal(t)).toBeNull(); }
});
