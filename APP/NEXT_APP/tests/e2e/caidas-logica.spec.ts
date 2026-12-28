import { expect, test } from "@playwright/test";
import { HUECO, revisarNota, sumar, tituloCaida, vueltaCaida, type Caso } from "../../src/lib/caidas";
import type { Reinicio } from "../../src/lib/estado-servidor";

const BASE = Date.parse("2026-12-27T03:12:00Z"), MIN = 60_000;
const r = (min: number, que: Reinicio["que"] = "reinicio", pieza = "portfolio_web", vuelve: number | null = 17): Reinicio => ({ fecha: new Date(BASE + min * MIN), pieza, que, mal: 60, vuelve });
const guardado = (c: Caso, id = "a", cerrada = false): Caso => ({ ...c, id, cerrada });

test("cada caída abre un caso, y leer la misma lista otra vez no abre otro", () => {
    const { nuevos } = sumar([], [r(0), r(0, "reinicio", "portfolio_nginx")]);
    expect(nuevos.map((c) => [c.pieza, c.veces])).toEqual([["portfolio_web", 1], ["portfolio_nginx", 1]]);
    expect(sumar(nuevos.map((c, i) => guardado(c, String(i))), [r(0), r(0, "reinicio", "portfolio_nginx")])).toEqual({ nuevos: [], cambiados: [] });
});
test("lo que se cae varias veces seguidas es un caso, y queda con lo peor que pasó", () => {
    const [c] = sumar([], [r(0), r(20), r(40), r(41, "no vuelve", "portfolio_web", null)]).nuevos;
    expect(c).toMatchObject({ veces: 3, que: "no vuelve", vuelve: null, inicio: new Date(BASE), ultima: new Date(BASE + 41 * MIN) });
    expect(sumar([], [r(0), r(61)]).nuevos).toHaveLength(2);
    // El caso ya guardado se actualiza en vez de duplicarse.
    const { nuevos, cambiados } = sumar([guardado(sumar([], [r(0)]).nuevos[0]!)], [r(0), r(30)]);
    expect([nuevos.length, cambiados.map((x) => [x.id, x.veces])]).toEqual([0, [["a", 2]]]);
});
test("si vuelve a caerse después de cerrar el caso, se abre otro", () => {
    const cerrado = guardado(sumar([], [r(0)]).nuevos[0]!, "a", true);
    expect(sumar([cerrado], [r(0)]).nuevos).toEqual([]);
    expect(sumar([cerrado], [r(0), r(30)]).nuevos).toHaveLength(1);
});
test("cuando el sitio espera a la base, el caso es de la base", () => {
    const [c] = sumar([], [r(0, "espera a la base")]).nuevos;
    expect(tituloCaida(c!)).toBe("La base de datos dejó de responder");
});
test("un rato largo sin medir es una caída del servidor entero; una publicación, no", () => {
    const h = (min: number) => ({ desde: new Date(BASE), hasta: new Date(BASE + min * MIN) });
    expect(sumar([], [], [h(10)]).nuevos).toEqual([]); expect(HUECO).toBeGreaterThan(10 * MIN);
    const [c] = sumar([], [], [h(125)]).nuevos;
    expect([tituloCaida(c!), vueltaCaida(c!)]).toEqual(["El servidor entero dejó de funcionar", "Estuvo 2 horas sin medirse"]);
    expect(sumar([guardado(c!, "a", true)], [], [h(125)]).nuevos).toEqual([]);
    // El hueco que dejó una caída ya anotada no es otra.
    expect(sumar([], [r(1, "no vuelve")], [h(30)]).nuevos.map((x) => x.que)).toEqual(["no vuelve"]);
});
test("dice cómo volvió, sin dar por arreglado lo que solo se reinició", () => {
    const de = (x: Reinicio) => vueltaCaida(sumar([], [x]).nuevos[0]!);
    expect(de(r(0))).toBe("Reinicio automático a los 60 s. Volvió en 17 s");
    expect(de(r(0, "reinicio", "portfolio_web", null))).toBe("Reinicio automático a los 60 s. No se vio volver");
    expect(de(r(0, "no vuelve"))).toBe("No volvió con tres reinicios en una hora");
    // Reinicio que no aguanta y vuelta a la versión anterior: un solo caso, que no se da por arreglado.
    const [c, ...mas] = sumar([], [r(0, "reinicio", "portfolio_web", null), r(2, "volvió a la versión anterior", "portfolio_web", 9)]).nuevos;
    expect(mas).toEqual([]); expect(c).toMatchObject({ veces: 1, cerrada: false });
    expect(vueltaCaida(c!)).toBe("Reiniciar no bastó. Funciona con la versión anterior, que volvió en 9 s");
});
test("no se cierra sin la causa y sin lo que se cambió", () => {
    expect(revisarNota("", "Subí el tope de memoria")).toHaveProperty("error"); expect(revisarNota("Se llenó la memoria", "  nada ")).toHaveProperty("error");
    expect(revisarNota("x".repeat(2001), "Subí el tope de memoria")).toHaveProperty("error");
    expect(revisarNota(" Se llenó la memoria ", "Subí el tope de memoria")).toEqual({ causa: "Se llenó la memoria", prevencion: "Subí el tope de memoria" });
});
