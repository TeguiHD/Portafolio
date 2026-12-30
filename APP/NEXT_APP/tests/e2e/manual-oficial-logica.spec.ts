import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { JSDOM } from "jsdom";
import { indizar } from "../../src/modules/manual/buscar";
import { paraLeer } from "../../src/modules/manual/buscar";
import { elegir, type Pesos } from "../../src/modules/manual/clasificar";
import { embarazada } from "../../src/modules/manual/persona";
import { leeDe, OFICIALES, type Oficial } from "../../src/modules/manual/oficial";
import { ENTRADAS, LEYES, POR_SU_NOMBRE, SALUD } from "../../src/modules/manual/tipos";
import { cargarServidor } from "./servidor-de-prueba";
import { readFileSync } from "node:fs";

/** Lo de salud del manual: frases copiadas de guías oficiales. Aquí se vigila que nadie las retoque y que siempre se sepa a quién llamar en Chile. */
const frases = (o: Oficial) => o.partes.flatMap((p) => p.citas.flatMap((c) => c.t.flat())), mio = (o: Oficial) => [...o.llama, ...o.choca, ...o.falta, ...o.partes.map((p) => p.h), o.titulo, ...(o.antes ? [o.antes[0]] : [])];
const D = { nonce: "n", sitio: "https://sitio", tarjeta: "https://sitio/t.jpg" };
const doc = async () => cargarServidor<{ SOLO_OFICIAL: Oficial[]; documentoOficial(o: Oficial, d: typeof D): string; documentoManual(d: typeof D): string }>("src/modules/manual/documento.ts", {});

test("las frases son las que se copiaron: para cambiar una hay que volver a la guía", () => {
    expect(OFICIALES).toHaveLength(38); expect(createHash("sha256").update(JSON.stringify(OFICIALES.map((o) => [o.id, o.partes, o.fuentes.map((f) => f.url)]))).digest("hex").slice(0, 16), "si cambió a propósito, scripts/manual/oficial.mjs la rehace desde los textos comprobados").toBe("e0a9cefef16268fd");
});
test("el título de cada página nombra el tema entero y cabe en el buscador", async () => {
    const { documentoOficial, SOLO_OFICIAL } = await doc();
    for (const o of SOLO_OFICIAL) { const d = new JSDOM(documentoOficial(o, D)).window.document, t = d.title; expect(t, o.id).toContain(o.titulo); expect(t.length, t).toBeLessThanOrEqual(62); expect(d.querySelector('meta[name="description"]')!.getAttribute("content")!.length, o.id).toBeLessThanOrEqual(165); }
});
test("ninguna manda a llamar a un número de otro país, y arriba va uno de Chile", () => {
    for (const o of OFICIALES) { for (const t of [...frases(o), ...mio(o)]) expect(t, o.id).not.toMatch(/\b911\b|1-800|\b112\b|\b107\b/); if ((SALUD.includes(o.id) || o.clase === "ley") && !o.llama.length) continue; if (o.id === "entregar-un-arma") { expect(o.llama.join(" ")).toMatch(/\b133\b/); continue; } if (o.id !== "agua-para-tomar") expect(o.llama.join(" "), o.id).toMatch(/\b131\b|\*4141|600 360 7777/); }
});
test("cada cita nombra su fuente y su licencia, y todas las fuentes se usan", () => {
    for (const o of OFICIALES) { const usa = new Set(o.partes.flatMap((p) => p.citas.map((c) => c.de))); expect([...usa].sort(), o.id).toEqual(o.fuentes.map((_, i) => i)); for (const f of o.fuentes) { expect(f.url, o.id).toMatch(/^https:\/\/([\w-]+\.)*(medlineplus\.gov|cdc\.gov|argentina\.gob\.ar|sanidad\.gob\.es|minsal\.cl|fda\.gov|cancer\.gov|niddk\.nih\.gov|insst\.es|bcn\.cl|diariooficial\.interior\.gob\.cl)\//); expect(f.bajada).toMatch(/^2026-/); } expect(o.falta.length, `${o.id}: qué falta`).toBeGreaterThan(0); }
});
test("lo que escribe el sitio es corto y no promete nada", () => { for (const o of OFICIALES) for (const t of mio(o)) { expect(t.split(/\s+/).length, `${o.id}: ${t}`).toBeLessThanOrEqual(26); expect(t, o.id).not.toMatch(/\bsegur[oa]s?\b|a salvo|sin peligro/i); } });
test("atragantarse: antes de la maniobra se lee que no es para una guagua", async () => {
    const { documentoOficial, SOLO_OFICIAL } = await doc(), d = new JSDOM(documentoOficial(SOLO_OFICIAL.find((o) => o.id === "se-atora")!, D)).window.document;
    expect(d.querySelector(".urge")!.textContent).toMatch(/no sirve para una guagua de menos de un año/); expect(d.querySelector("h1 + .urge"), "va pegado al título").not.toBeNull();
    for (const q of d.querySelectorAll("blockquote")) { expect(q.getAttribute("cite")).toMatch(/^https:/); expect(q.nextElementSibling!.querySelector("a")!.getAttribute("href")).toBe(q.getAttribute("cite")); }
});
test("en el índice, lo de salud lleva a su página y sigue diciendo a quién llamar", async () => {
    const { documentoManual, SOLO_OFICIAL } = await doc(), d = new JSDOM(documentoManual(D)).window.document, bajo = d.querySelector("#herido")!;
    expect(bajo.querySelector("h2 + p a")!.getAttribute("href")).toBe("tel:131"); const l = [...bajo.querySelectorAll(".lleva a")].map((a) => a.getAttribute("href"));
    for (const id of ENTRADAS[0]!.fichas) expect(l, id).toContain(`/manual/${id}`); const rutas = JSON.parse(d.querySelector("#indice")!.textContent!).rutas as string[]; for (const o of SOLO_OFICIAL) expect(rutas, "queda guardada sin internet").toContain(`/manual/${o.id}`);
});
test("quien busca una urgencia recibe el teléfono y después la guía", () => {
    const pesos = JSON.parse(readFileSync("public/emergencia/pesos.json", "utf8")) as Pesos, I = indizar([]);
    for (const [q, va] of [["no respira", "no-respira"], ["se quemó con agua hirviendo", "se-quemo"], ["tiene hipotermia", "mucho-frio"], ["diarrea", "diarrea"], ["golpe de calor", "golpe-de-calor"]] as const) expect(leeDe(elegir(q, I, pesos).ids[0]!).map(([id]) => id), q).toContain(va);
});
test("lo que se lee con calma aparece por su nombre, y las urgencias siguen primero", () => {
    const pesos = JSON.parse(readFileSync("public/emergencia/pesos.json", "utf8")) as Pesos, I = indizar([]), T = indizar(OFICIALES.filter((o) => POR_SU_NOMBRE.includes(o.id)).map((o) => ({ id: o.id, titulo: o.titulo, primero: "x" })), true);
    for (const [q, id] of [["se rompió el condón", "anticonceptivos"], ["me duele la regla", "ciclo-menstrual"], ["bochornos", "menopausia"], ["todo me da vueltas", "vertigo"], ["me salió un bulto en el pecho", "cancer-senales"], ["gluten", "celiaquia"], ["accidente nuclear", "emergencia-radiacion"], ["cuánto ejercicio hacer", "ejercicio"]] as const) expect(paraLeer(q, T), q).toContain(id);
    for (const q of ["no respira", "tomó cloro", "me quiero matar", "le duele el pecho", "sangra mucho", "huele a gas"]) expect(paraLeer(q, T), q).toEqual([]);
    for (const [q, va] of [["se quebró el brazo", "fractura"], ["se cortó el dedo con un cuchillo", "herida-cortante"], ["mi guagua tiene fiebre", "fiebre"], ["se me hincharon los pies y estoy embarazada", "embarazo-alarmas"]] as const) expect(leeDe(elegir(q, I, pesos).ids[0]!).map(([id]) => id), q).toContain(va);
});
test("una ley se lee por pregunta: cada artículo va con su número y su enlace, y se dice que ningún abogado la revisó", async () => {
    const { documentoOficial, SOLO_OFICIAL } = await doc(), l = SOLO_OFICIAL.filter((o) => o.clase === "ley"); expect(l.map((o) => o.id).sort()).toEqual([...LEYES].sort());
    for (const o of l) {
        const d = new JSDOM(documentoOficial(o, D)).window.document, p = [...d.querySelectorAll(".ley > details")]; expect(p.length, o.id).toBe(o.partes.length); expect(d.querySelector(".tal")!.textContent, o.id).toMatch(/Ningún abogado revisó/);
        for (const q of d.querySelectorAll(".ley blockquote")) { const a = q.nextElementSibling!; expect(a.querySelector("a")!.getAttribute("href"), o.id).toBe(q.getAttribute("cite")); expect(a.textContent, o.id).toMatch(/, (artículo \d|\d{2,3}\.\d{3})/); }
        expect(d.querySelector("main")!.textContent, `${o.id}: cita como pide la Biblioteca`).toMatch(/Biblioteca del Congreso Nacional|Diario Oficial/); expect(d.querySelector(".llama"), "sin la barra de teléfonos").toBeNull();
    }
});
test("la ley se ofrece por lo que se pregunta, y no a quien está en peligro", () => {
    const T = indizar(OFICIALES.filter((o) => POR_SU_NOMBRE.includes(o.id)).map((o) => ({ id: o.id, titulo: o.titulo, primero: "x" })), true);
    for (const [q, id] of [["me piden el carnet los carabineros", "me-controla-la-policia"], ["me atrasé con el crédito", "intereses-de-una-deuda"], ["permiso para quemar pasto", "hacer-fogata"], ["cuánta bencina puedo guardar", "guardar-combustible"], ["permiso para volar un dron", "volar-un-dron"], ["licencia de pesca", "pescar-con-la-ley"], ["es legal cazar conejos", "cazar-con-la-ley"], ["me robaron el arma", "entregar-un-arma"]] as const) expect(paraLeer(q, T), q).toContain(id);
    for (const q of ["se está quemando el pasto", "un dron me sigue", "le dispararon", "me están robando", "se quemó con bencina"]) expect(paraLeer(q, T), q).toEqual([]);
});
test("«embarazada» es quien lo está, no quien quiere evitarlo", () => {
    for (const q of ["estoy embarazada y sangro", "quedé embarazada qué hago", "embarazo de 8 meses y me duele la cabeza"]) expect(embarazada(q), q).toBe(true);
    for (const q of ["no quiero quedar embarazada", "para que no quede embarazada", "cómo evitar un embarazo", "puedo quedar embarazada con la regla"]) expect(embarazada(q), q).toBe(false);
});
test("cada anticonceptivo va en la misma línea que su cifra", async () => {
    const { documentoOficial, SOLO_OFICIAL } = await doc(), d = new JSDOM(documentoOficial(SOLO_OFICIAL.find((o) => o.id === "anticonceptivos")!, D)).window.document, l = [...d.querySelectorAll("li")].filter((x) => x.querySelector(":scope > b"));
    expect(l.length).toBeGreaterThan(18); for (const [n, cifra] of [["Condón masculino", "13"], ["Parche (sistema transdérmico)", "unas 7"], ["Varilla implantable", "menos de 1"]] as const) expect(l.find((x) => x.querySelector("b")!.textContent === n)?.textContent, n).toContain(`${cifra} pueden quedar`.replace("menos de 1 pueden", "menos de 1 puede")); expect(d.querySelector(".urge")).toBeNull();
    const t = [...d.querySelectorAll(".cifras div")].map((x) => [x.querySelector("dt")!.textContent, x.querySelector("dd")!.textContent]); expect(t).toHaveLength(17); expect(t.filter(([, n]) => !n)).toEqual([]);
    for (const [n, v] of [["Cirugía de esterilización para hombres", "menos de 1"], ["Inyección anticonceptiva", "hasta 4"], ["Condón masculino", "13"], ["Capuchón cervical con espermicida", "entre 22 y 23"], ["Esponja con espermicida", "17"]]) expect(t.find(([x]) => x === n)?.[1], n).toBe(v);
});
