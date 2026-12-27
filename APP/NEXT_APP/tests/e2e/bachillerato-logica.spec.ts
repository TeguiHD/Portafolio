import { expect, test } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { hasta, planear, termino } from "../../src/modules/juegos/bachillerato/bot";
import { BASTA_MS, casilla, CASILLAS, CATEGORIAS, completa, empezar, empieza, entregar, ganadores, gritar, LARGO, LETRAS, limpiar, MAX, opinar, pasar, RECOGE_MS, RITMOS, RONDAS, SORTEA_MS, sumarse, valores, type Hoja, type Partida } from "../../src/modules/juegos/bachillerato/motor";
import { conocida, PALABRAS } from "../../src/modules/juegos/bachillerato/palabras";
import { desempacar, desempacarHoja, desempacarHola, desempacarOpino, desempacarVoy, empacar, empacarHoja, empacarHola, empacarOpino, empacarVoy, type Foto } from "../../src/modules/juegos/bachillerato/red";

/** Las reglas del Bachillerato, el bot, sus palabras y lo que viaja. La pantalla se prueba en bachillerato.spec.ts. */
const azar = () => azarCon(7), ANA: Hoja = ["Marta", "Maipú", "mono", "manzana", "mesa", "médica"], BETO: Hoja = ["Mario", "maipu", "mosca", "mote", "mesa", "mecánico"], CARO: Hoja = ["Marta", "Lima", "", "miel", "martillo", "m"];
const escribiendo = (gente = [0, 1, 2]): Partida => ({ ...pasar(empezar(gente, "normal", azar()), SORTEA_MS, azar()), letra: "M" });
const revisando = (): Partida => { let p = pasar(gritar(escribiendo(), 0), BASTA_MS, azar()); for (const [g, h] of [ANA, BETO, CARO].entries()) p = entregar(p, g, h); return p; };

test("cada casilla tiene palabras con cada letra, sin repetir y del largo que cabe", () => {
    for (const { id } of CATEGORIAS) {
        expect(PALABRAS[id], id).toHaveLength(LETRAS.length);
        for (const [i, l] of [...LETRAS].entries()) { const p = PALABRAS[id][i]!; expect(p.length, `${id} ${l}`).toBeGreaterThanOrEqual(3); expect(new Set(p).size, `${id} ${l}`).toBe(p.length); for (const w of p) { expect(empieza(w, l), `${id}: ${w}`).toBe(true); expect(limpiar(w)).toBe(w); } }
    }
    expect(conocida("lugar", "VIÑA DEL MAR")).toBe(true); expect(conocida("oficio", "Médico")).toBe(true); expect(conocida("oficio", "abogado")).toBe(true); expect(conocida("animal", "mesa")).toBe(false);
});

test("lo que se escribe se limpia, y la tilde o la mayúscula no cambian la letra", () => {
    expect(limpiar("  Río   Bueno<b>9")).toBe("Río Buenob"); expect(limpiar("x".repeat(40))).toHaveLength(LARGO); expect(empieza("Ángel", "A")).toBe(true); expect(empieza("a", "A")).toBe(false); expect(empieza("ñandú", "N")).toBe(false); expect(completa(ANA, "M")).toBe(true); expect(completa(CARO, "M")).toBe(false);
});

test("una ronda: sale la letra, se escribe, alguien grita y quedan ocho segundos", () => {
    let p = empezar([0, 1], "rapido", azar()); expect(p.fase).toBe("sortea"); expect(LETRAS).toContain(p.letra); expect(gritar(p, 0)).toBe(p);
    p = pasar(p, SORTEA_MS, azar()); expect(p).toMatchObject({ fase: "escribe", queda: RITMOS.rapido }); expect(gritar(p, 5)).toBe(p);
    const g = gritar(p, 1); expect(g).toMatchObject({ fase: "basta", basta: 1, queda: BASTA_MS }); expect(gritar(g, 0)).toBe(g); expect(gritar({ ...p, queda: 3000 }, 1).queda).toBe(3000);
    const r = pasar(g, BASTA_MS, azar()); expect(r).toMatchObject({ fase: "recoge", queda: RECOGE_MS }); expect(entregar(r, 0, ANA).fase).toBe("recoge"); expect(entregar(entregar(r, 0, ANA), 1, BETO).fase).toBe("revisa");
    expect(entregar(r, 0, ANA, [0]).fase).toBe("revisa"); expect(pasar(r, RECOGE_MS, azar())).toMatchObject({ fase: "revisa", gano: [0, 0] }); expect(pasar(p, RITMOS.rapido, azar()).fase).toBe("recoge");
});

test("los puntos: diez si es la única, cinco si se repite, cero si falta o es con otra letra", () => {
    const p = revisando(); expect(p.fase).toBe("revisa");
    expect(valores(p)).toEqual([[5, 5, 10, 10, 5, 10], [10, 5, 10, 10, 5, 10], [5, 0, 0, 10, 10, 0]]); expect(p.gano).toEqual([45, 50, 25]);
});

test("una respuesta cae si más de la mitad de los demás dice que no vale, y nadie saca la suya", () => {
    let p = revisando(); const maipu = casilla(0, 1); p = opinar(p, 1, [maipu], false); expect(p.gano[0]).toBe(45); p = opinar(p, 2, [maipu], false); expect(p.gano[0]).toBe(40); expect(p.gano[1]).toBe(55);
    p = opinar(p, 2, [], false); expect(p.gano).toEqual([45, 50, 25]); p = opinar(p, 0, [casilla(0, 0), casilla(1, 0), 47], true); expect(p.objeta[0]).toEqual([casilla(1, 0)]); expect(p.listos).toEqual([0]);
    p = opinar(opinar(p, 1, [], true), 2, [], true); const q = pasar(p, 0, azar()); expect(q).toMatchObject({ fase: "sortea", ronda: 2, puntos: p.gano }); expect(q.letra).not.toBe(p.salieron);
});

test("la partida son cinco letras distintas y gana quien suma más; con cero nadie", () => {
    let p = empezar([0, 1], "rapido", azar()); const letras = new Set<string>();
    for (let i = 0; i < 400 && p.fase !== "fin"; i++) { letras.add(p.letra); p = pasar(p, 5000, azarCon(i)); if (p.fase === "recoge") p = entregar(p, 1, CATEGORIAS.map((c) => PALABRAS[c.id][LETRAS.indexOf(p.letra)]![0]!)); }
    expect(p.fase).toBe("fin"); expect(letras.size).toBe(RONDAS); expect(p.puntos).toEqual([0, 60 * RONDAS]); expect(ganadores(p)).toEqual([1]); expect(ganadores({ gente: [0, 1], puntos: [0, 0] })).toEqual([]); expect(ganadores({ gente: [0, 3], puntos: [5, 5] })).toEqual([0, 3]);
});

test("quien llega tarde entra con cero, y quien se va no frena la revisión", () => {
    const p = sumarse(escribiendo([0, 1]), [0, 1, 4]); expect(p.gente).toEqual([0, 1, 4]); expect(p.puntos).toEqual([0, 0, 0]); expect(sumarse(p, [0, 1])).toBe(p);
    const r = sumarse(revisando(), [0, 1, 2, 5]); expect(r.listos).toEqual([5]); expect(valores(r)[3]).toEqual([0, 0, 0, 0, 0, 0]); expect(pasar(opinar(revisando(), 0, [], true), 0, azar(), [0]).ronda).toBe(2);
});

test("el bot llena a lo largo del tiempo, a veces deja vacías y solo grita con las seis", () => {
    let vacias = 0, gritos = 0, antes = 0;
    for (let i = 0; i < 300; i++) { const letra = LETRAS[i % LETRAS.length]!, p = planear(letra, RITMOS.normal, azarCon(i)), n = [0.1, 0.4, 0.7, 1.1].map((t) => hasta(p, RITMOS.normal * t).filter(Boolean).length); expect([...n].sort((a, b) => a - b)).toEqual(n); for (const w of p.hoja) { if (w) expect(empieza(w, letra)).toBe(true); else vacias++; } if (termino(p, RITMOS.normal)) { gritos++; expect(completa(p.hoja, letra)).toBe(true); } antes += +termino(p, RITMOS.normal * 0.5); }
    expect(vacias / 1800).toBeGreaterThan(0.06); expect(vacias / 1800).toBeLessThan(0.14); expect(gritos).toBeGreaterThan(80); expect(gritos).toBeLessThan(220); expect(antes).toBe(0);
});

test("los mensajes van y vuelven iguales, y la foto más grande cabe en uno", () => {
    const larga = "ñandú ñandú ñandú".padEnd(LARGO, "ñ"), gente = Array.from({ length: MAX }, (_, i) => i), todas = gente.flatMap((g) => CATEGORIAS.map((_, c) => casilla(g, c)));
    const f: Foto = { n: 99999, vez: 12, fase: "revisa", queda: 74210, ritmo: 80000, ronda: 5, rondas: 5, letra: "M", gente, puntos: gente.map(() => 240), gano: gente.map(() => 60), nombres: gente.map(() => "ÑandúÑandúÑa"), basta: 7, llenas: gente.map(() => 6), hojas: gente.map(() => CATEGORIAS.map(() => larga)), objeta: gente.map((g) => todas.filter((n) => Math.floor(n / CASILLAS) !== g)), listos: gente };
    expect(desempacar(empacar(f))).toEqual(f); expect(new TextEncoder().encode(empacar(f)).length).toBeLessThan(4096); expect(desempacar(empacar({ ...f, fase: "recoge", hojas: gente.map((g) => (g % 2 ? [] : null)) }))?.hojas[1]).toEqual([]);
    expect(desempacarHola(empacarHola("Ana"))).toBe("Ana"); expect(desempacarVoy(empacarVoy(1, 2, 6, true))).toEqual({ vez: 1, ronda: 2, llenas: 6, basta: true }); expect(desempacarHoja(empacarHoja(1, 2, ANA))).toEqual({ vez: 1, ronda: 2, hoja: ANA }); expect(desempacarOpino(empacarOpino(3, 1, [4, 8], false))).toEqual({ vez: 3, ronda: 1, no: [4, 8], listo: false });
    expect(empacarHoja(1e6, 99, CATEGORIAS.map(() => larga)).length).toBeLessThan(400); expect(empacarOpino(1e6, 99, todas.slice(CASILLAS), true).length).toBeLessThan(260);
});

test("un mensaje inventado no entra", () => {
    for (const t of ["", "E", "E{}", "E[]", "X[1]", "H[5]", 'H["<b>"]', "V[1,1,9,0]", "V[1,1,6,2]", 'S[1,1,["a"]]', `S[1,1,${JSON.stringify([...ANA.slice(1), "<img>"])}]`, "O[1,1,[99],0]", "O[1,1,[3,3],0]", "O[1,1,[-1],1]"]) for (const leer of [desempacar, desempacarHola, desempacarVoy, desempacarHoja, desempacarOpino]) expect(leer(t), t).toBeNull();
    const f = JSON.parse(empacar({ n: 1, vez: 1, fase: "escribe", queda: 1, ritmo: 1, ronda: 1, rondas: 5, letra: "M", gente: [0, 1], puntos: [0, 0], gano: [0, 0], nombres: Array<string>(MAX).fill(""), basta: -1, llenas: [0, 0], hojas: [null, null], objeta: [[], []], listos: [] }).slice(1)) as unknown[]; expect(desempacar(`E${JSON.stringify(f)}`)).not.toBeNull();
    for (const [i, malo] of [[2, 9], [7, "Ñ"], [7, "MM"], [8, []], [8, [0, 0]], [8, [0, 9]], [9, [1]], [11, ["<b>"]], [12, 8], [14, [["<b>"], null]], [15, [[50], []]], [16, [8]]] as const) { const g = [...f]; g[i] = malo; expect(desempacar(`E${JSON.stringify(g)}`), `${i}: ${JSON.stringify(malo)}`).toBeNull(); }
});
