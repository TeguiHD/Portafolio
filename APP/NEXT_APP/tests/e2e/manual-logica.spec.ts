import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Script } from "node:vm";
import { expect, test } from "@playwright/test";
import { JSDOM } from "jsdom";
import { buscar, casi, conCalma, indizar, palabras, paraLeer } from "../../src/modules/manual/buscar";
import { CAJONES, clasificar, elegir, rasgos, type Pesos } from "../../src/modules/manual/clasificar";
import { apartes, DECIRES } from "../../src/modules/manual/decires";
import publicadas from "../../src/modules/manual/fichas.json" with { type: "json" };
import { ENTRADAS, esAparte, PARA_APRENDER, type Ficha } from "../../src/modules/manual/tipos";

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
        for (const d of [f.revisada, f.vence]) expect(d).toMatch(/^\d{4}-\d\d-\d\d$/); expect(f.vence > f.revisada, f.id).toBe(true); expect([...ENTRADAS, ...PARA_APRENDER].some((e) => e.fichas.includes(f.id)), `${f.id} se encuentra desde el índice`).toBe(true);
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
    const I = indizar([]), hay = new Set([...I.ids, ...[...ENTRADAS, ...PARA_APRENDER].flatMap((e) => e.fichas), "nada"]); expect(clasificar("agua", PESOS).map((v) => v.clase).filter((c) => !hay.has(c)), "arreglar un computador ya no lo trata").toEqual(["computador-no-prende"]); for (const e of ENTRADAS) expect(new Set(e.fichas).size, e.id).toBe(e.fichas.length); expect(PESOS.base).toHaveLength(PESOS.clases.length);
    expect(elegir("picó una araña", I, null)).toEqual(buscar("picó una araña", I)); expect(elegir("", I, PESOS)).toEqual({ como: "nada", ids: [] });
    for (const q of ["", "jajaja", "a".repeat(5000), "🔥🔥", "<script>"]) { const v = clasificar(q, PESOS); expect(v.reduce((a, x) => a + x.p, 0), q).toBeCloseTo(1, 5); expect(rasgos(q).every((k) => k >= 0 && k < CAJONES)).toBe(true); }
});
test("lo que se lee con tiempo no entra al buscador de urgencias: se ofrece aparte, por su nombre, y nunca con una letra de diferencia", () => {
    const todas = publicadas as unknown as Ficha[], de = todas.filter((f) => esAparte(f.id)), I = indizar(todas.filter((f) => !esAparte(f.id))), T = indizar(de, true);
    expect(de.length).toBeGreaterThan(10); for (const f of de) { expect(I.ids, f.id).not.toContain(f.id); expect(paraLeer(f.titulo, T), f.titulo).toContain(f.id); }
    for (const [q, id] of [["cómo funciona un radar", "radar"], ["quiero hacer compost", "compost"], ["qué es la memoria ram", "computador-por-dentro"], ["constelaciones", "estrellas"], ["cómo dibujar una cara", "dibujar"], ["gorgojos en la harina", "guardar-cosecha"]] as const) expect(paraLeer(q, T), q).toContain(id);
    for (const q of ["la radio tiene puro ruido", "no respira", "está temblando fuerte", "se tragó una pila", "me perdí en el cerro", "huele a gas", ""]) expect(paraLeer(q, T), q).toEqual([]);
});
test("una pregunta con calma muestra primero lo que explica, y una urgencia nunca queda debajo", () => {
    const todas = publicadas as unknown as Ficha[], I = indizar(todas.filter((f) => !esAparte(f.id))), T = indizar(todas.filter((f) => esAparte(f.id)), true);
    const primeroExplica = (q: string) => elegir(q, I, PESOS).como === "cerca" && conCalma(q) && paraLeer(q, T).length > 0;
    expect(primeroExplica("¿Cómo funciona un radar?")).toBe(true); expect(conCalma("no respira")).toBe(false);
    // Cada nombre y cada dicho de una urgencia, también escritos como pregunta.
    const urgentes = todas.filter((f) => !esAparte(f.id)).flatMap((f) => [f.titulo, ...f.sinonimos, ...(DECIRES[f.id] ?? "").split(", ")]).filter(Boolean);
    expect(urgentes.length).toBeGreaterThan(100); expect(urgentes.flatMap((u) => [u, `por qué ${u}`, `qué es ${u}`, `cómo se hace ${u}`]).filter(primeroExplica).filter((q) => !/ (PC|cifrado)$/.test(q))).toEqual([]); // Esos dos son de aparatos: preguntar qué son no es una urgencia.
});
test("lo ajeno no recibe una ficha como si fuera la respuesta", () => {
    const I = indizar((publicadas as unknown as Ficha[]).filter((f) => !esAparte(f.id)));
    for (const q of ["cómo programar en rust", "resultado del partido de la roja", "receta de pie de limón", "arriendo departamento en Ñuñoa"]) expect(["nada", "cerca"], q).toContain(elegir(q, I, PESOS).como);
});
test("lo de reparar, orientarse y fabricar también se encuentra como se dice en la casa", () => {
    const I = indizar((publicadas as unknown as Ficha[]).filter((f) => !esAparte(f.id)));
    for (const [q, id] of [["enchufo el celular y no pasa nada", "baterias"], ["me perdí en el cerro", "orientarse"], ["se me suelta la cuerda del toldo", "nudos"], ["la radio tiene puro ruido", "radio"], ["se tapó la boquilla de la impresora 3d", "impresora-3d"], ["por qué no se caen los aviones", "volar"], ["se cortó la luz y me queda poca batería", "baterias"], ["está temblando fuerte", "terremoto-y-tsunami"]] as const) expect(elegir(q, I, PESOS).ids[0], q).toBe(id);
});

/** La página de verdad, con el programa que se publica. El documento lleva «server-only», que afuera de Next no se deja importar. */
type Doc = { documentoManual(d: { nonce: string; sitio: string; tarjeta: string }): string };
let html = "";
test.beforeAll(async () => {
    const { build } = await import("esbuild"), { outputFiles } = await build({ entryPoints: ["src/modules/manual/documento.ts"], bundle: true, write: false, format: "esm", platform: "node", tsconfig: "tsconfig.json", logLevel: "error", alias: { "server-only": "./tests/e2e/datos/nada.js" } });
    html = ((await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0]!.contents).toString("base64")}`)) as Doc).documentoManual({ nonce: "a", sitio: "https://devnico.cl", tarjeta: "https://devnico.cl/t.jpg" });
});
function abre() {
    const pagina = new JSDOM(html, { url: "https://devnico.cl/manual", runScripts: "outside-only" }), { window } = pagina, d = window.document, pedidos: { url: string; priority?: string }[] = [];
    d.documentElement.classList.add("js"); let llegan: (p: Pesos | null) => void = () => {};
    Object.assign(window, { fetch: (url: string, o?: { priority?: string }) => { pedidos.push({ url, ...o }); return new Promise((bien) => { llegan = (p) => bien({ ok: !!p, json: async () => p }); }); } });
    new Script(`(()=>{${readFileSync("public/emergencia/manual.js", "utf8")}})()`).runInContext(pagina.getInternalVMContext());
    const salida = d.getElementById("salida")!, q = d.getElementById("q") as HTMLInputElement;
    return { d, pedidos, salida, lista: d.getElementById("entradas")!, pesos: async (p: Pesos | null) => { llegan(p); await new Promise((r) => setTimeout(r, 20)); }, busca: (t: string) => { q.value = t; d.getElementById("buscador")!.dispatchEvent(new window.Event("submit", { cancelable: true })); return salida.textContent!; } };
}
test("mientras los pesos no llegan no dice que el manual no lo trata, y la lista sigue a la vista", async () => {
    const p = abre(); expect.soft(p.pedidos[0], "es lo que contesta: no va detrás de todo lo demás").not.toHaveProperty("priority", "low");
    for (const q of ["jajaja", "no se que hacer", "huele a gas", "no respira", "se quebró la pierna", "resultado del partido de ayer"]) { expect.soft(p.busca(q), q).not.toMatch(/no trata eso/); expect(p.salida.textContent, q).toMatch(/[Ll]lama/); expect(p.lista.hidden, q).toBe(false); }
    p.busca("no respira"); expect(p.salida.querySelector("a")!.getAttribute("href")).toBe("tel:131"); expect(p.d.activeElement).toBe(p.salida.querySelector("a"));
    await p.pesos(PESOS); expect(p.lista.hidden).toBe(true); expect(p.d.activeElement, "al rehacer la respuesta no se pierde el lugar").toBe(p.salida.querySelector("a"));
    expect(p.busca("resultado del partido de ayer")).toBe("El manual no trata eso. Si es urgente, llama."); expect(p.busca("no respira"), "a quien llama no se le explica qué trata el manual").toMatch(/^Llama:/);
});
test("antes de la ficha de un aparato va el 131, y Enter lleva a la ficha", async () => {
    const p = abre(), va = () => p.d.activeElement!.getAttribute("href");
    for (const pesos of [null, PESOS]) { await p.pesos(pesos); p.busca("mi celular no carga"); expect(p.salida.querySelector("p")!.textContent).toBe("¿Alguien está en peligro? Llama al 131"); expect(p.salida.querySelector("a")!.getAttribute("href")).toBe("tel:131"); expect(va()).toBe("/manual/baterias"); }
    p.busca("cómo me oriento sin brújula"); expect(p.salida.textContent, "lo que no es de un aparato no la lleva").not.toContain("¿Alguien está en peligro?");
});
test("si la ficha de un aparato acompaña a un teléfono, el 131 va entre los dos", async () => {
    const p = abre();
    for (const pesos of [null, PESOS]) {
        await p.pesos(pesos); p.busca("el cable del celular se cortó y se le ven los hilos"); const l = [...p.salida.querySelectorAll("a")].map((a) => a.getAttribute("href")!), ficha = l.findIndex((a) => a.startsWith("/manual/"));
        if (ficha >= 0) expect(l.slice(0, ficha), l.join(", ")).toContain("tel:131");
        p.busca("ya compré la cuerda"); expect([...p.salida.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual(["tel:*4141", "tel:131", "/manual/crisis-de-salud-mental", "/manual/nudos"]);
    }
});
test("cuando llegan los pesos, quien estaba en un teléfono sigue en ese y no en otro", async () => {
    const p = abre(); p.busca("mi marido me pega"); const l = [...p.salida.querySelectorAll("a")]; expect(l.slice(0, 2).map((a) => a.getAttribute("href"))).toEqual(["tel:133", "tel:1455"]);
    l[1]!.focus(); await p.pesos(PESOS); expect(p.d.activeElement!.getAttribute("href")).toBe("tel:1455");
});
test("si los pesos no se pudieron bajar, sigue buscando por palabras", async () => {
    const p = abre(); await p.pesos(null); expect(p.busca("jajaja")).toBe("Si es urgente, llama."); expect(p.lista.hidden).toBe(false); p.busca("se tragó una pila"); expect(p.salida.querySelector("a")!.getAttribute("href")).toBe("tel:131");
});
test("lo escrito no queda en la dirección aunque se envíe antes de que el programa cargue", () => { const d = new JSDOM(html).window.document; expect([...d.querySelectorAll("form [name]")]).toEqual([]); expect(d.querySelector("input#q")).not.toBeNull(); });
test("cada título de la entrada tiene debajo lo que promete, y nada de trámites internos", () => {
    const d = new JSDOM(html).window.document, bajo = (id: string) => d.getElementById(id)!;
    expect(bajo("herido").querySelector("h2 + p")!.textContent).toBe("Llama al 131."); for (const a of d.querySelectorAll('#entradas a[href^="#"]')) { const s = d.querySelector(a.getAttribute("href")!)!; expect(s.querySelector("h2")!.textContent, "se abre lo que se tocó").toBe(a.textContent); expect(s.querySelectorAll(".lleva a").length + s.querySelectorAll("a[href^=tel]").length, a.textContent!).toBeGreaterThan(0); }
    expect(d.querySelectorAll(".que a")).toHaveLength(9); expect(d.querySelector("main")!.textContent).not.toMatch(/se publican|calefacción/);
    const gas = [...bajo("temblo").querySelectorAll("a")].find((a) => /gas/i.test(a.textContent!)); expect(gas, "hay algo para quien huele gas").toBeDefined(); expect(gas!.getAttribute("href")).toMatch(/^(tel:132|\/manual\/gas-de-la-estufa)$/);
});
test("el buscador carga en un iPhone anterior a iOS 16.4: ninguna expresión mira hacia atrás", () => { expect(readFileSync("public/emergencia/manual.js", "utf8")).not.toMatch(/\(\?<[!=]/); });
test("el programa publicado es el que sale de su código", async () => {
    const { compila } = (await import("../../scripts/emergencia/armar.mjs" as string)) as { compila: (cual: string) => Promise<Uint8Array> }, b = Buffer.from(await compila("manual")), v = JSON.parse(readFileSync("src/modules/emergencia/version.json", "utf8")) as { manual: string; pesos: string }, sello = (x: Buffer) => createHash("sha256").update(x).digest("hex").slice(0, 12);
    expect(b.equals(readFileSync("public/emergencia/manual.js")), "correr node scripts/emergencia/armar.mjs").toBe(true); expect(v.manual).toBe(sello(b)); expect(v.pesos).toBe(sello(readFileSync("public/emergencia/pesos.json")));
});
