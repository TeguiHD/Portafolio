import { expect, test } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { empacar } from "../../src/modules/juegos/comun/duelo";
import { acomodar, apuntar, BARCOS, cabe, calza, casillas, comprometer, esFlota, flotaAlAzar, flotaDe, leer, mostrar, nombre, responder, type Flota, type Lado, type NivelNaval } from "../../src/modules/juegos/naval/motor";

const C = `c${"0".repeat(40)}`, F: Flota = [0, 20, 40, 60, 80]; // todos acostados, en A1, B1, C1, D1 y E1
/** Una partida completa entre dos bots; devuelve las jugadas y cuántos tiros hizo cada uno. */
async function jugar(flotas: [Flota, Flota], niveles: [NivelNaval, NivelNaval], azar: () => number) {
    const sal = "abcdefghijklmnop", js = [await comprometer(flotas[0], sal), await comprometer(flotas[1], sal)], tiros = [0, 0];
    for (;;) {
        const e = leer(js)!; expect(e, js.at(-1)).not.toBeNull(); const q = e.turno; if (e.espera === "nada") return { js, tiros, e };
        if (e.espera === "tiro") { tiros[q]!++; js.push(String(apuntar(e.mares[(1 - q) as Lado], niveles[q]!, azar))); } else js.push(e.espera === "respuesta" ? responder(flotas[q]!, e) : e.espera === "pase" ? "p" : mostrar(flotas[q]!, sal));
    }
}

test("los barcos caben en el mar y no se pisan", () => {
    expect(casillas(4, 0)).toEqual([0, 1]); expect(casillas(4, 1)).toEqual([0, 10]); expect(cabe(0, 5 * 2)).toBe(true); expect(cabe(0, 6 * 2)).toBe(false); expect(cabe(0, 60 * 2 + 1)).toBe(false);
    expect(esFlota(F)).toBe(true); expect(esFlota([0, 2, 40, 60, 80])).toBe(false); expect(esFlota([0, 20, 40, 60])).toBe(false);
    const azar = azarCon(3); for (let i = 0; i < 300; i++) expect(esFlota(flotaAlAzar(azar))).toBe(true);
    expect(nombre(0)).toBe("A1"); expect(nombre(99)).toBe("J10");
});

test("al mover un barco encima de otro, va al lugar libre más cercano", () => {
    expect(acomodar(F, 4, 9, 9, false)).toBe(98 * 2); expect(acomodar(F, 4, 0, 0, false)).toBe(23 * 2); const l = acomodar(F, 0, 9, 0, true)!; expect(esFlota([l, ...F.slice(1)])).toBe(true);
});

test("quien acierta sigue; con agua pasa el turno", () => {
    let e = leer([C, C])!; expect([e.turno, e.espera]).toEqual([0, "tiro"]);
    e = leer([C, C, "0"])!; expect([e.turno, e.espera]).toEqual([1, "respuesta"]); expect(responder(F, e)).toBe("t");
    e = leer([C, C, "0", "t"])!; expect([e.turno, e.espera, e.mares[1].tiros.get(0)]).toEqual([0, "tiro", 1]);
    e = leer([C, C, "99", "a"])!; expect([e.turno, e.espera]).toEqual([0, "pase"]); e = leer([C, C, "99", "a", "p"])!; expect([e.turno, e.espera]).toEqual([1, "tiro"]);
    e = leer([C, C, "40", "t", "41"])!; expect(responder(F, e)).toBe("h4-80");
});

test("no se aceptan jugadas que no corresponden", () => {
    for (const js of [["0"], [C, "c12"], [C, C, "100"], [C, C, "0", "t", "0"], [C, C, "0", "p"], [C, C, "0", "a", "5"], [C, C, "0", "h4-0"], [C, C, "40", "t", "41", "h4-82"], [C, C, "40", "t", "41", "h4-80", "42", "h4-84"]]) expect(leer(js), js.slice(2).join(" ")).toBeNull();
});

test("al final se revisa que nadie haya movido sus barcos ni mentido", async () => {
    const { js, e } = await jugar([F, flotaAlAzar(azarCon(8))], ["medio", "dificil"], azarCon(1)); expect(await calza(e, 0)).toBe(true); expect(await calza(e, 1)).toBe(true); expect(flotaDe(e.muestras[0])).toEqual(F);
    const k = js.findIndex((j, i) => i > js.length - 3 && j[0] === "m"), otra = [...js]; otra[k] = mostrar(flotaAlAzar(azarCon(99)), "abcdefghijklmnop"); expect(await calza(leer(otra)!, (k % 2) as Lado)).toBe(false);
    // Contestar «agua» donde hay un barco también se nota.
    const sal = "abcdefghijklmnop", c = await comprometer(F, sal), base = leer([c, C, "99", "a", "p", "0", "a", "p"])!; expect(await calza({ ...base, muestras: [mostrar(F, sal), null] }, 0)).toBe(false);
});

test("el bot difícil hunde todo en menos tiros que el medio, y el medio que el fácil; y toda partida cabe en un mensaje", async () => {
    const media = async (n: NivelNaval) => { let suma = 0; const azar = azarCon(11); for (let i = 0; i < 40; i++) { const f = flotaAlAzar(azar); let js = [C, C], t = 0; for (;;) { const e = leer(js)!; if (e.gana !== null) break; if (e.espera === "tiro" && e.turno === 0) { t++; js = [...js, String(apuntar(e.mares[1], n, azar))]; } else if (e.espera === "respuesta") js = [...js, responder(f, e)]; else if (e.turno === 0) js = [...js, "p"]; else { /* el otro lado dispara al agua para devolver el turno */ const libre = Array.from({ length: 100 }, (_, c) => c).find((c) => !e.mares[0].tiros.has(c)); if (libre === undefined) break; js = [...js, String(libre), "a", "p"]; } } suma += t; } return suma / 40; };
    const [f, m, d] = [await media("facil"), await media("medio"), await media("dificil")]; expect(d).toBeLessThan(m); expect(m).toBeLessThan(f); expect(d).toBeLessThan(50);
    let largo = 0; const azar = azarCon(5); for (let i = 0; i < 12; i++) { const { js } = await jugar([flotaAlAzar(azar), flotaAlAzar(azar)], ["facil", "facil"], azar); largo = Math.max(largo, empacar({ n: 1798300000, abre: 1, modo: "", rinde: null, jugadas: js }).length); } expect(largo).toBeLessThan(2500);
    expect(BARCOS.map((b) => b.largo)).toEqual([5, 4, 3, 3, 2]);
});
