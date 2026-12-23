import { expect, test } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { alMenos, justos, pensar, probable, type NivelBot } from "../../src/modules/juegos/dudo/bot";
import { cantar, cerrar, enJuego, enPalabras, minimo, nueva, retirar, seCalza, sePuede, seDuda, tirar, ultimo, type Canto, type Mesa, type Pinta } from "../../src/modules/juegos/dudo/motor";
import { avance, comprobar, dadosDe, desempacar, desempacarPedido, empacar, empacarPedido, esAnterior, inventar, publica, sellar, todos, type Publica } from "../../src/modules/juegos/dudo/red";

/** Las reglas, los bots y los dados sellados del dudo, sin navegador. */
const tras = (m: Mesa, ...c: [number, Pinta][]): Mesa => c.reduce((x, [cantidad, pinta]) => { expect(sePuede(x, { cantidad, pinta }), `${cantidad} de ${pinta}`).toBe(true); return cantar(x, { cantidad, pinta }); }, m);

test("subir: más dados de cualquier pinta, o los mismos de una pinta más alta", () => {
    const m = tras(nueva(3), [4, 3]);
    expect([2, 3, 4, 5, 6].map((p) => minimo(m, p as Pinta))).toEqual([5, 5, 4, 4, 4]);
    expect(sePuede(m, { cantidad: 4, pinta: 3 })).toBe(false); expect(sePuede(m, { cantidad: 16, pinta: 6 })).toBe(false); expect(sePuede(m, { cantidad: 4.5, pinta: 6 })).toBe(false);
});
test("a los ases se baja a la mitad más uno y de los ases se sale con el doble más uno", () => {
    expect([[7, 4], [8, 5], [5, 3], [1, 1]].map(([n]) => minimo(tras(nueva(4), [n!, 3]), 1))).toEqual([4, 5, 3, 1]);
    const ases = tras(nueva(4), [3, 4], [2, 1]); expect(minimo(ases, 1)).toBe(3); expect(minimo(ases, 4)).toBe(5); expect(minimo({ ...nueva(2), dichos: [{ de: 1, cantidad: 5, pinta: 1 }] }, 6)).toBeNull();
});
test("no se parte con ases, salvo con un solo dado", () => { expect(minimo(nueva(3), 1)).toBeNull(); expect(minimo({ ...nueva(3), dados: [1, 5, 5], obligo: [true, false, false] }, 1)).toBe(1); });
test("dudar: pierde un dado quien se equivocó, y esa persona parte la ronda siguiente", () => {
    const m = tras(nueva(3), [4, 5]), manos = [[5, 5, 2, 3, 4], [1, 6, 6, 2, 2], [5, 3, 3, 3, 3]];
    const a = cerrar(m, manos, "duda"); expect(a.cierre).toMatchObject({ hay: 4, pierde: 1, recupera: null }); expect(a.mesa).toMatchObject({ dados: [5, 4, 5], turno: 1, ronda: 2, dichos: [], gana: null });
    const b = cerrar(tras(nueva(3), [5, 5]), manos, "duda"); expect(b.cierre.pierde).toBe(0); expect(b.mesa.turno).toBe(0);
});
test("calzar: exacto recupera un dado, hasta cinco; si no, lo pierde", () => {
    const manos = [[5, 5, 2, 3, 4], [1, 6, 6], [5, 3, 3, 3, 3]], m = tras({ ...nueva(3), dados: [5, 3, 5] }, [4, 5]);
    expect(cerrar(m, manos, "calza")).toMatchObject({ cierre: { recupera: 1, pierde: null }, mesa: { dados: [5, 4, 5], turno: 1 } });
    expect(cerrar({ ...m, dados: [5, 5, 5] }, manos, "calza").mesa.dados).toEqual([5, 5, 5]);
    expect(cerrar(tras({ ...nueva(3), dados: [5, 3, 5] }, [3, 5]), manos, "calza")).toMatchObject({ cierre: { recupera: null, pierde: 1 } });
    const pocos = tras({ ...nueva(4), dados: [2, 2, 1, 2] }, [2, 5]); expect(seCalza(pocos)).toBe(false); expect(seCalza(cantar(pocos, { cantidad: 3, pinta: 5 }))).toBe(true); expect(seDuda(nueva(2))).toBe(false);
});
test("obligar: una vez por persona, sin comodines y con la pinta fija para quien tiene más de un dado", () => {
    const antes = tras({ ...nueva(3), dados: [2, 5, 1], obligo: [false, false, true] }, [6, 5]), { mesa: o } = cerrar({ ...antes, dichos: [{ de: 0, cantidad: 6, pinta: 5 }] }, [[2, 3], [1, 2, 3, 4, 6], [4]], "duda");
    expect(o).toMatchObject({ dados: [1, 5, 1], obliga: true, turno: 0 }); expect(minimo(o, 1)).toBe(1);
    const s = tras(o, [1, 3]); expect([1, 2, 3, 4].map((p) => minimo(s, p as Pinta))).toEqual([null, null, 2, null]); expect(minimo(tras(s, [2, 3]), 6)).toBe(3);
    expect(cerrar(s, [[3], [1, 1, 2, 4, 5], [6]], "duda").cierre.hay).toBe(1); expect(cerrar({ ...antes, obligo: [true, false, true] }, [[2, 3], [1, 2, 3, 4, 6], [4]], "duda").mesa.obliga).toBe(false);
});
test("quien queda sin dados sale, y gana la última persona", () => {
    const m = { ...nueva(3), dados: [1, 2, 3], turno: 2, dichos: [{ de: 0, cantidad: 3, pinta: 6 as Pinta }] }; const a = cerrar(m, [[2], [3, 3], [4, 4, 4]], "duda"); expect(a.mesa).toMatchObject({ dados: [0, 2, 3], turno: 1, gana: null });
    expect(cerrar({ ...m, dados: [1, 0, 3] }, [[2], [], [4, 4, 4]], "duda").mesa).toMatchObject({ dados: [0, 0, 3], gana: 2 }); expect(retirar({ ...nueva(2), turno: 1 }, 1)).toMatchObject({ gana: 0, dados: [5, 0] });
});
test("los cantos se dicen como en la mesa", () => { expect(([[1, 1], [1, 6], [2, 3], [4, 5], [16, 2]] as [number, Pinta][]).map(([cantidad, pinta]) => enPalabras({ cantidad, pinta }))).toEqual(["un as", "una sexta", "dos trenes", "cuatro quinas", "16 tontos"]); });

test("las probabilidades son las de verdad", () => {
    expect(alMenos(1, 2, true)).toBeCloseTo(5 / 9, 10); expect(alMenos(2, 2, false)).toBeCloseTo(1 / 36, 10); expect(justos(0, 3, true) + justos(1, 3, true) + justos(2, 3, true) + justos(3, 3, true)).toBeCloseTo(1, 10);
    const m = tras(nueva(2), [3, 5]); expect(probable(m, [5, 1, 5, 2, 2], { cantidad: 3, pinta: 5 })).toBe(1); expect(probable(m, [5, 1, 2, 2, 2], { cantidad: 8, pinta: 5 })).toBe(0);
});
test("los bots siempre hacen algo permitido y se nota el nivel", () => {
    const azar = azarCon(11), jugar = (niveles: NivelBot[]): number => { let m = nueva(niveles.length, Math.floor(azar() * niveles.length)); for (let r = 0; m.gana === null; r++) { expect(r).toBeLessThan(200); const manos = m.dados.map((d) => tirar(d, azar)); for (;;) { const j = pensar({ mesa: m, yo: m.turno, mano: manos[m.turno]! }, niveles[m.turno]!, azar, 6); if (j.que === "canta") { if (!sePuede(m, j.canto)) throw new Error(JSON.stringify([m, j])); m = cantar(m, j.canto); continue; } if (!(j.que === "calza" ? seCalza(m) : seDuda(m))) throw new Error(JSON.stringify([m, j])); m = cerrar(m, manos, j.que).mesa; break; } } return m.gana; };
    let a = 0, b = 0; for (let i = 0; i < 240; i++) if (jugar(i % 2 ? ["medio", "facil"] : ["facil", "medio"]) === (i % 2 ? 0 : 1)) a++; for (let i = 0; i < 80; i++) if (jugar(i % 2 ? ["dificil", "medio"] : ["medio", "dificil"]) === (i % 2 ? 0 : 1)) b++;
    expect(a / 240).toBeGreaterThan(0.58); expect(b / 80).toBeGreaterThan(0.52); for (const n of [3, 6]) jugar(Array.from({ length: n }, (_, i) => (["facil", "medio", "dificil"] as const)[i % 3]!));
});

test("por enlace: nadie elige sus dados y un secreto cambiado se nota", async () => {
    const p: Publica = { ...publica(77, nueva(3), [0, 1, 2]), azares: [inventar(), inventar(), inventar()] }, s = [inventar(), inventar(), inventar()]; p.secretos = s; p.sellos = await Promise.all(s.map((x, i) => sellar(x, 77, 1, i))); expect(todos(p.mesa, p.sellos)).toBe(true);
    const bien = await comprobar(p); expect(bien.falsos).toEqual([]); expect(bien.manos.map((m) => m.length)).toEqual([5, 5, 5]); expect(bien.manos[1]).toEqual(await dadosDe(p, 1, s[1]!));
    // Mi propio azar no mueve mis dados; el de otra persona, sí.
    expect(await dadosDe({ ...p, azares: [p.azares[0]!, inventar(), p.azares[2]!] }, 1, s[1]!)).toEqual(bien.manos[1]); const otros = await Promise.all(Array.from({ length: 12 }, () => dadosDe({ ...p, azares: [inventar(), p.azares[1]!, p.azares[2]!] }, 1, s[1]!))); expect(new Set(otros.map(String)).size).toBeGreaterThan(8);
    expect((await comprobar({ ...p, secretos: [s[0]!, inventar(), s[2]!] })).falsos).toEqual([1]); expect((await comprobar({ ...p, sellos: [p.sellos[1]!, p.sellos[1]!, p.sellos[2]!] })).falsos).toEqual([0]);
    const cuenta = Array<number>(7).fill(0); for (let i = 0; i < 700; i++) for (const d of await dadosDe(p, 0, inventar())) cuenta[d]!++; for (const d of [1, 2, 3, 4, 5, 6]) expect(cuenta[d]! / 3500).toBeCloseTo(1 / 6, 1);
});
test("por enlace: la mesa viaja entera y lo mal hecho se descarta", () => {
    const m = tras(nueva(6, 2), [4, 5], [5, 5]), p: Publica = { ...publica(9, m, [0, 1, 3, 4, 5, 6]), etapa: "muestra", respuesta: { que: "calza", quien: 4 }, sellos: Array.from({ length: 6 }, inventar), azares: Array.from({ length: 6 }, inventar), secretos: ["", inventar(), "", "", "", ""] };
    expect(desempacar(empacar(p))).toEqual(p); expect(empacar({ ...p, mesa: { ...m, dichos: Array.from({ length: 60 }, () => ({ de: 5, cantidad: 30, pinta: 6 as Pinta })) } }).length).toBeLessThan(4000);
    const a = JSON.parse(empacar(p).slice(1)) as unknown[]; for (const [i, v] of [[0, 0], [1, 9], [3, 6], [5, 7], [6, [5]], [6, [5, 5, 5, 5, 5, 6]], [7, [1]], [8, [0, 1]], [8, [0, 1, 7]], [9, ["x", "", "", "", "", ""]], [12, 0], [12, [2, 0]], [13, [0, 1, 1, 2, 3, 4]], [13, [0, 1, 2, 3, 4, 8]], [2, 1.5]] as const) expect(desempacar(`E${JSON.stringify(a.map((x, k) => (k === i ? v : x)))}`), `${i} ${JSON.stringify(v)}`).toBeNull();
    for (const t of ["", "E", "E{}", "E[]", "X[1]", "E[1,2"]) expect(desempacar(t)).toBeNull();
    const c: Canto = ultimo(m)!; for (const q of [{ que: "sello", partida: 9, ronda: 1, valor: inventar() }, { que: "canta", partida: 9, ronda: 1, n: 2, cantidad: c.cantidad, pinta: c.pinta }, { que: "duda", partida: 9, ronda: 1, n: 2 }] as const) expect(desempacarPedido(empacarPedido(q))).toEqual(q);
    for (const t of ["", "Z[1,1,1]", "J[1,1,0,0,3]", "J[1,1,0,3,7]", "J[1,1,0,31,3]", 'S[1,1,"zz"]', "D[1,1]", "D[1,0,0]", "constructor", `C[1,1,"${"a".repeat(200)}"]`]) expect(desempacarPedido(t), t).toBeNull();
    const q = publica(9, m, [0, 1, 3, 4, 5, 6]); expect(esAnterior(q, p)).toBe(true); expect(esAnterior(p, q)).toBe(false); expect(esAnterior(p, p)).toBe(false); expect(avance(p)).toEqual([9, 1, 3, 2]); expect(enJuego(m)).toBe(30);
});
