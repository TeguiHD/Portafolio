import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { JSDOM } from "jsdom";
import { indizar } from "../../src/modules/manual/buscar";
import { elegir, type Pesos } from "../../src/modules/manual/clasificar";
import { leeDe, OFICIALES, type Oficial } from "../../src/modules/manual/oficial";
import { ENTRADAS } from "../../src/modules/manual/tipos";
import { cargarServidor } from "./servidor-de-prueba";
import { readFileSync } from "node:fs";

/** Lo de salud del manual: frases copiadas de guías oficiales. Aquí se vigila que nadie las retoque y que siempre se sepa a quién llamar en Chile. */
const frases = (o: Oficial) => o.partes.flatMap((p) => p.citas.flatMap((c) => c.t)), mio = (o: Oficial) => [...o.llama, ...o.choca, ...o.falta, ...o.partes.map((p) => p.h), o.titulo];
const D = { nonce: "n", sitio: "https://sitio", tarjeta: "https://sitio/t.jpg" };
const doc = async () => cargarServidor<{ SOLO_OFICIAL: Oficial[]; documentoOficial(o: Oficial, d: typeof D): string; documentoManual(d: typeof D): string }>("src/modules/manual/documento.ts", {});

test("las frases son las que se copiaron: para cambiar una hay que volver a la guía", () => {
    expect(OFICIALES).toHaveLength(13); expect(createHash("sha256").update(JSON.stringify(OFICIALES.map((o) => [o.id, o.partes, o.fuentes.map((f) => f.url)]))).digest("hex").slice(0, 16), "si cambió a propósito, scripts/manual/oficial.mjs la rehace desde los textos comprobados").toBe("cf200472ff972f0f");
});
test("el título de cada página nombra el tema entero y cabe en el buscador", async () => {
    const { documentoOficial, SOLO_OFICIAL } = await doc();
    for (const o of SOLO_OFICIAL) { const d = new JSDOM(documentoOficial(o, D)).window.document, t = d.title; expect(t, o.id).toContain(o.titulo); expect(t.length, t).toBeLessThanOrEqual(62); expect(d.querySelector('meta[name="description"]')!.getAttribute("content")!.length, o.id).toBeLessThanOrEqual(165); }
});
test("ninguna manda a llamar a un número de otro país, y arriba va uno de Chile", () => {
    for (const o of OFICIALES) { for (const t of [...frases(o), ...mio(o)]) expect(t, o.id).not.toMatch(/\b911\b|1-800|\b112\b|\b107\b/); if (o.id !== "agua-para-tomar") expect(o.llama.join(" "), o.id).toMatch(/\b131\b|\*4141|600 360 7777/); }
});
test("cada cita nombra su fuente y su licencia, y todas las fuentes se usan", () => {
    for (const o of OFICIALES) { const usa = new Set(o.partes.flatMap((p) => p.citas.map((c) => c.de))); expect([...usa].sort(), o.id).toEqual(o.fuentes.map((_, i) => i)); for (const f of o.fuentes) { expect(f.url, o.id).toMatch(/^https:\/\/([\w-]+\.)*(medlineplus\.gov|cdc\.gov|argentina\.gob\.ar|sanidad\.gob\.es|minsal\.cl)\//); expect(f.bajada).toMatch(/^2026-/); } expect(o.falta.length, `${o.id}: qué falta`).toBeGreaterThan(0); }
});
test("lo que escribe el sitio es corto y no promete nada", () => { for (const o of OFICIALES) for (const t of mio(o)) { expect(t.split(/\s+/).length, `${o.id}: ${t}`).toBeLessThanOrEqual(26); expect(t, o.id).not.toMatch(/\bsegur[oa]s?\b|a salvo|sin peligro/i); } });
test("atragantarse: antes de la maniobra se lee que no es para una guagua", async () => {
    const { documentoOficial, SOLO_OFICIAL } = await doc(), d = new JSDOM(documentoOficial(SOLO_OFICIAL.find((o) => o.id === "se-atora")!, D)).window.document;
    expect(d.querySelector(".urge")!.textContent).toMatch(/no sirve para una guagua de menos de un año/); expect(d.querySelector("h1 + .urge"), "va pegado al título").not.toBeNull();
    for (const q of d.querySelectorAll("blockquote")) { expect(q.getAttribute("cite")).toMatch(/^https:/); expect(q.nextElementSibling!.querySelector("a")!.getAttribute("href")).toBe(q.getAttribute("cite")); }
});
test("en el índice, lo de salud lleva a su página y sigue diciendo a quién llamar", async () => {
    const { documentoManual, SOLO_OFICIAL } = await doc(), d = new JSDOM(documentoManual(D)).window.document, bajo = d.querySelector("#herido")!;
    expect(bajo.nextElementSibling!.querySelector("a")!.getAttribute("href")).toBe("tel:131"); const l = [...bajo.nextElementSibling!.nextElementSibling!.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    for (const id of ENTRADAS[0]!.fichas) expect(l, id).toContain(`/manual/${id}`); const rutas = JSON.parse(d.querySelector("#indice")!.textContent!).rutas as string[]; for (const o of SOLO_OFICIAL) expect(rutas, "queda guardada sin internet").toContain(`/manual/${o.id}`);
});
test("quien busca una urgencia recibe el teléfono y después la guía", () => {
    const pesos = JSON.parse(readFileSync("public/emergencia/pesos.json", "utf8")) as Pesos, I = indizar([]);
    for (const [q, va] of [["no respira", "no-respira"], ["se quemó con agua hirviendo", "se-quemo"], ["tiene hipotermia", "mucho-frio"], ["diarrea", "diarrea"], ["golpe de calor", "golpe-de-calor"]] as const) expect(leeDe(elegir(q, I, pesos).ids[0]!).map(([id]) => id), q).toContain(va);
});
