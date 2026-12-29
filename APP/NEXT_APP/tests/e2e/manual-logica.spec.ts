import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { buscar, casi, indizar, palabras } from "../../src/modules/manual/buscar";
import { CAJONES, clasificar, elegir, rasgos, type Pesos } from "../../src/modules/manual/clasificar";
import { apartes } from "../../src/modules/manual/decires";
import publicadas from "../../src/modules/manual/fichas.json" with { type: "json" };
import { ENTRADAS, type Ficha } from "../../src/modules/manual/tipos";

/** El manual: qué se puede publicar, cuánto se puede escribir y qué responde el buscador. */
/** Con MANUAL_BORRADORES se miden también las que todavía no se publican. */
const DE = process.env.MANUAL_BORRADORES, BORRADORES = DE ? readdirSync(DE).filter((n) => n.endsWith(".json")).map((n) => ({ ...(JSON.parse(readFileSync(join(DE, n), "utf8")) as Ficha), revisada: "2026-12-29" })) : [];
const FICHAS = [...(publicadas as unknown as Ficha[]), ...BORRADORES], cuenta = (t: string) => t.trim().split(/\s+/).filter(Boolean).length, lineas = (f: Ficha) => [...f.urgencia, ...f.casos.flatMap((c) => c.puntos), ...f.no, ...f.sin_esto, ...f.despues, ...f.saber];
/** Dos fichas inventadas: la prueba del buscador no depende de cuáles estén publicadas. */
const linea = (t: string) => ({ t, f: [1] }), base = { certeza: "una", certeza_nota: "", revisada: "2026-12-29", vence: "2027-12-29", casos: [], no: [], sin_esto: [], despues: [], saber: [], fuentes: [] } as const;
const DOS = [
    { ...base, id: "se-atora", titulo: "Alguien se atora", urgencia: [linea("No puede toser: actúa ya.")], pasos: [{ orden: "Dale cinco golpes en la espalda.", f: [1] }], sinonimos: ["se atragantó", "comida en la garganta"] },
    { ...base, id: "agua-para-tomar", titulo: "Agua para tomar", urgencia: [linea("No tomes agua con olor a bencina.")], pasos: [{ orden: "Hiérvela un minuto.", f: [1] }], sinonimos: ["agua turbia", "cloro", "hervir"] },
] as unknown as Ficha[], INDICE = indizar(DOS);

test("cada ficha publicada cabe en lo que se alcanza a leer y cada línea tiene su fuente", () => {
    for (const f of FICHAS) {
        expect(cuenta(f.titulo), f.titulo).toBeLessThanOrEqual(6); expect(f.pasos.length, f.id).toBeGreaterThanOrEqual(3); expect(f.pasos.length, f.id).toBeLessThanOrEqual(7); expect(f.urgencia.length, f.id).toBeLessThanOrEqual(5);
        for (const p of f.pasos) { expect(cuenta(p.orden), p.orden).toBeLessThanOrEqual(13); expect(cuenta(p.apoyo ?? ""), p.apoyo).toBeLessThanOrEqual(16); expect(p.f.length, p.orden).toBeGreaterThan(0); }
        for (const l of lineas(f)) expect(l.f.length, l.t).toBeGreaterThan(0);
        for (const l of f.no) expect(l.t, "lo que no se hace lleva el «no» en la misma línea").toMatch(/^(No|Nunca) /);
        const citadas = new Set([...lineas(f), ...f.pasos].flatMap((x) => x.f)), hay = new Set(f.fuentes.map((x) => x.n)); for (const n of citadas) expect(hay.has(n), `${f.id}: falta la fuente ${n}`).toBe(true);
        for (const x of f.fuentes) { expect(x.url).toMatch(/^https:\/\//); }
        for (const d of [f.revisada, f.vence]) expect(d).toMatch(/^\d{4}-\d\d-\d\d$/); expect(f.vence > f.revisada, f.id).toBe(true); expect(ENTRADAS.some((e) => e.fichas.includes(f.id)), `${f.id} no está en ninguna entrada`).toBe(true);
    }
});
test("ninguna ficha promete seguridad ni da una dosis", () => {
    for (const f of FICHAS) for (const t of [f.titulo, ...lineas(f).map((l) => l.t), ...f.pasos.flatMap((p) => [p.orden, p.apoyo ?? ""])]) expect(t, t).not.toMatch(/\b(es segur[oa]|a salvo|sin peligro|garantiza|\d+ ?mg)\b/i);
});
test("a lo publicado no entran borradores, notas de trabajo ni citas textuales", () => {
    for (const f of publicadas as unknown as Ficha[]) { for (const interno of ["borrador", "notas", "falta"]) expect(f, `${f.id}: ${interno}`).not.toHaveProperty(interno); for (const x of f.fuentes) expect(x, f.id).not.toHaveProperty("frases"); }
    const f = readFileSync("src/modules/manual/fichas.ts", "utf8"); expect(f).toContain("process.env.MANUAL_BORRADORES"); expect(f).toContain("borrador: true");
});

test("busca como se escribe con apuro: sin tildes, en otro tiempo verbal y con una letra mal puesta", () => {
    for (const q of ["se atragantó", "SE ATRAGANTO", "mi hijo se está atragantando", "se atraganto con comida", "se atrganto"]) expect(buscar(q, INDICE), q).toEqual({ como: "ficha", ids: ["se-atora"] });
    for (const q of ["cloro", "cómo hervir agua", "hirviendo agua turvia"]) expect(buscar(q, INDICE).ids[0], q).toBe("agua-para-tomar");
});
test("lo que el manual no trata lo dice, y no responde con la ficha menos mala", () => {
    for (const q of ["cómo programar en rust", "resultado del partido", "", "de la"]) expect(buscar(q, INDICE).como, q).toBe("nada");
});
test("lo que todavía no tiene ficha lleva al teléfono o a la página que sí sirve", () => {
    for (const [q, id] of [["está naciendo la guagua", "parto"], ["se quebró la pierna", "golpe"], ["picó una araña", "picadura"], ["incendio en el cerro", "incendio"], ["están entrando a robar", "delito"]]) expect(buscar(q!, INDICE), q).toMatchObject({ como: "aparte", ids: [id] });
});
test("las palabras se comparan por su raíz y con una sola letra de diferencia", () => {
    expect(palabras("¡Respirando!")).toEqual(palabras("respira")); expect(palabras("llama al 131 o *4141")).toEqual(["yam", "131", "*4141"]); for (const [a, b] of [["kemadura", "quemadura"], ["ablar", "hablar"], ["serro", "cerro"], ["guagua", "guagüa"]]) expect(palabras(a!), a).toEqual(palabras(b!));
    expect(casi("sangre", "sagnre")).toBe(true); expect(casi("cloro", "clro")).toBe(true); expect(casi("cloro", "claro")).toBe(true); expect(casi("cloro", "carro")).toBe(false); expect(casi("sol", "sal")).toBe(false);
});

/** Los pesos que baja el teléfono. */
const PESOS = JSON.parse(readFileSync("public/emergencia/pesos.json", "utf8")) as Pesos;
test("mientras una ficha no esté publicada, el buscador dice a quién llamar", () => {
    const I = indizar([]);
    for (const [q, id] of [["no respira", "no-respira"], ["se está atorando", "se-atora"], ["tomó cloro", "se-intoxico"], ["quiero morirme", "crisis-de-salud-mental"], ["encontré una pistola", "arma-encontrada"], ["se quemó con agua hirviendo", "se-quemo"]] as const) {
        const r = elegir(q, I, PESOS); expect(r.ids[0], q).toBe(id); expect(["aparte", "cerca"], q).toContain(r.como); expect(apartes([]).find((a) => a.id === id)!.a, q).toMatch(/^tel:/);
    }
    expect(apartes(["no-respira"]).some((a) => a.id === "no-respira")).toBe(false);
});
test("cada clase que aprendió tiene algo que mostrar, y sin los pesos se busca igual", () => {
    const I = indizar([]), hay = new Set([...I.ids, ...ENTRADAS.flatMap((e) => e.fichas), "nada"]); expect(PESOS.clases.filter((c) => !hay.has(c))).toEqual([]); expect(PESOS.base).toHaveLength(PESOS.clases.length);
    expect(elegir("picó una araña", I, null)).toEqual(buscar("picó una araña", I)); expect(elegir("", I, PESOS)).toEqual({ como: "nada", ids: [] });
    for (const q of ["", "jajaja", "a".repeat(5000), "🔥🔥", "<script>"]) { const v = clasificar(q, PESOS); expect(v.reduce((a, x) => a + x.p, 0), q).toBeCloseTo(1, 5); expect(rasgos(q).every((k) => k >= 0 && k < CAJONES)).toBe(true); }
});
test("lo ajeno no recibe una ficha como si fuera la respuesta", () => {
    const I = indizar(publicadas as unknown as Ficha[]);
    for (const q of ["cómo programar en rust", "resultado del partido de la roja", "receta de pie de limón", "arriendo departamento en Ñuñoa"]) expect(["nada", "cerca"], q).toContain(elegir(q, I, PESOS).como);
});
test("lo de reparar, orientarse y fabricar también se encuentra como se dice en la casa", () => {
    const I = indizar(publicadas as unknown as Ficha[]);
    for (const [q, id] of [["el compu no parte", "computador-no-prende"], ["enchufo el celular y no pasa nada", "celular-no-carga"], ["me perdí en el cerro", "orientarse"], ["se me suelta la cuerda del toldo", "nudos"], ["la radio tiene puro ruido", "radio"], ["se tapó la boquilla de la impresora 3d", "impresora-3d"], ["por qué no se caen los aviones", "volar"], ["se cortó la luz y me queda poca batería", "baterias"], ["está temblando fuerte", "terremoto-y-tsunami"]] as const) expect(elegir(q, I, PESOS).ids[0], q).toBe(id);
});
