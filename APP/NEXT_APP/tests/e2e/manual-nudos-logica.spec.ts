import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import publicadas from "../../src/modules/manual/fichas.json" with { type: "json" };
import { NUDOS, type IdNudo, type PasoNudo } from "../../src/modules/manual/nudos/datos";
import { alisar, cruces, dibujar, intermedio } from "../../src/modules/manual/nudos/dibujo";
import type { Ficha } from "../../src/modules/manual/tipos";

/** Los nudos del manual. Un nudo dibujado con una sola hebra al revés no amarra: aquí se vigila cada cruce. */
/** Recorriendo cada cuerda de principio a fin: qué cruce es y si ahí pasa por encima (+) o por debajo (-). */
function leer(p: PasoNudo): string {
    const X = cruces(p.cuerdas.map((c) => alisar(c))).filter((x) => x.ta <= p.hasta[x.a]! && x.tb <= p.hasta[x.b]!), n = new Map<object, number>();
    const L = X.flatMap((x) => [{ c: x.a, t: x.ta, x, si: x.arriba === "a" }, { c: x.b, t: x.tb, x, si: x.arriba === "b" }]).sort((a, b) => a.c - b.c || a.t - b.t);
    for (const l of L) if (!n.has(l.x)) n.set(l.x, n.size + 1);
    return p.cuerdas.map((_, c) => L.filter((l) => l.c === c).map((l) => `${n.get(l.x)}${l.si ? "+" : "-"}`).join(" ")).join(" / ");
}
const AS = "1+ 2- 3- 4+ 5+ 6- 7- 3+ 5- 6+ 1- 2+ 7+ 4-";
/** Leídos en las figuras 2-10, 2-14, 2-18 y 2-19 del Guardacostas de EE. UU. y A-6 a A-8 del ATP 3-50.21; el tensor, de los pasos de AMC y Scout Life. */
const FIGURAS: Record<IdNudo, string[]> = {
    "as-de-guia": ["", "1- 1+", "1- 2+ 3- 1+ 2- 3+", AS, AS],
    ballestrinque: ["1- 1+", "1- 1+ 2+ 2-"],
    escota: ["1- 2+ / 2- 1+", "1+ 2- 3- 4+ 5- 6+ / 4- 7+ 2+ 1- 6- 5+ 7- 3+", "1+ 2- 3- 4+ 5- 6+ 7- 8+ 9- 10+ / 6- 11+ 12+ 13+ 2+ 1- 10- 9+ 13- 3+ 4- 12- 8- 7+ 11- 5+"],
    tensor: ["", "1+ 2- 3+ 4- 1- 2+ 3- 4+", "1+ 2- 3+ 4- 5+ 6- 7- 3- 4+ 5- 6+ 7+ 8+ 1- 2+ 8-"],
};
const TODOS = Object.entries(NUDOS) as [IdNudo, (typeof NUDOS)[IdNudo]][];

test("en cada paso, cada hebra pasa por donde pasa en la figura del manual de origen", () => {
    for (const [id, n] of TODOS) expect(n.pasos.map(leer), id).toEqual(FIGURAS[id]);
});
test("la prueba nota una sola hebra cambiada de lado", () => {
    const p = NUDOS["as-de-guia"].pasos[3]!, mal: PasoNudo = { ...p, cuerdas: [p.cuerdas[0]!.map(([x, y, z], i) => [x, y, i === 28 ? -z : z] as const)] };
    expect(leer(mal)).not.toBe(AS);
});
test("donde dos hebras se cruzan queda aire entre ellas, también mientras se mueven", () => {
    for (const [id, n] of TODOS) n.pasos.forEach((p, i) => {
        for (let f = i ? 0 : 1; f <= 1; f += 0.05) {
            const q = i ? intermedio(n.pasos[i - 1]!, p, Math.min(f, 1)) : p, forma = q.cuerdas.some((c, k) => c !== p.cuerdas[k] && c !== n.pasos[i - 1]?.cuerdas[k]);
            for (const x of cruces(q.cuerdas.map((c) => alisar(c)))) if (x.ta <= q.hasta[x.a]! && x.tb <= q.hasta[x.b]!) expect(x.aire, `${id} ${i}, ${f.toFixed(2)}`).toBeGreaterThan(forma ? 0 : 0.25);
        }
    });
});
test("el movimiento parte del paso anterior y termina en el dibujo impreso", () => {
    for (const [id, n] of TODOS) n.pasos.forEach((p, i) => {
        expect(dibujar(n, i ? intermedio(n.pasos[i - 1]!, p, 1) : p), `${id} ${i}`).toBe(dibujar(n, p));
        if (i) expect(leer(intermedio(n.pasos[i - 1]!, p, 0)), `${id} ${i}`).toBe(leer(n.pasos[i - 1]!));
    });
    // Apretar no cambia el nudo.
    const [, , , a, b] = NUDOS["as-de-guia"].pasos; for (let f = 0; f <= 1; f += 0.1) expect(leer(intermedio(a!, b!, f)), f.toFixed(1)).toBe(AS);
});
test("cada dibujo de la ficha existe, va en orden y ninguno queda sin usar", () => {
    const usa = (publicadas as unknown as Ficha[]).flatMap((f) => [...f.pasos, ...f.casos.flatMap((c) => c.puntos)].flatMap((x) => (x.dibujo ? [x.dibujo] : [])));
    expect(usa).toEqual(TODOS.flatMap(([id, n]) => n.pasos.map((_, i) => `${id}/${i}`)));
});
test("un dibujo pesa poco y solo trae trazos", () => {
    const l = TODOS.flatMap(([, n]) => n.pasos.map((p) => dibujar(n, p))); expect(l.join("").length).toBeLessThan(34_000);
    for (const s of l) { expect(s).not.toMatch(/NaN|Infinity|undefined/); expect(s.replace(/<(path|ellipse)( [a-z-]+="[^"<>]*")+\/>/g, "")).toBe(""); }
});
test("lo que queda sin internet incluye el programa que mueve los dibujos", () => {
    // La página nombra dos programas: quien guarda la copia tiene que buscarlos todos, no solo el primero.
    for (const f of ["public/sw.js", "src/modules/manual/cliente/manual.ts"]) expect(readFileSync(f, "utf8"), f).toMatch(/\.match\(\/\\\/emergencia\\\/\[a-z\]\+\\\.js\\\?v=\\w\+\/g\)/);
});
test("cada ficha publicada abre primero desde la copia del equipo, también la que lleva un número", () => {
    const es = new RegExp(/const esManual = \(ruta\) => \/(.+)\/\.test\(ruta\);/.exec(readFileSync("public/sw.js", "utf8"))![1]!);
    for (const f of publicadas) expect(`/manual/${f.id}`).toMatch(es); expect("/manual/../admin").not.toMatch(es);
});
