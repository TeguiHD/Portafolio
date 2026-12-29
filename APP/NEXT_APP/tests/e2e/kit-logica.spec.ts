import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { alcanza, bidones, calcular, contar, deLista, deMochila, kilosDeAguaEnMochila, litros, loTiene, TODO, total, vigente, type Datos, type Familia, type Fila } from "../../src/modules/emergencia/kit/cuenta";
import crudo from "../../src/modules/emergencia/kit/datos.json" with { type: "json" };
import { cuantas, faltaLaToma, familia, lee, LIMITES, nuevo, type Estado } from "../../src/modules/emergencia/kit/estado";
import { enSeisMeses, recordatorio } from "../../src/modules/emergencia/kit/recordatorio";
import { CONCENTRADOR, CONDICIONES, COTIZADOR, DIFIEREN, PRECIOS, PROHIBIDAS, SIN_PRUEBA, TEXTOS, TIENDAS, TOMAS, TRAMITES } from "../../src/modules/emergencia/kit/textos";
import { agua, columna, cuanto, delGrupo, fila, marcha, nombre, num, pesoAgua, quienes, segunda, tramite, yaEstan, type Contexto } from "../../src/modules/emergencia/kit/vista";
import version from "../../src/modules/emergencia/version.json" with { type: "json" };
import guardadas from "./datos/kit-familias.json" with { type: "json" };

/** /emergencia/kit: que la cuenta sea la de la investigación, que las condiciones también resten y que nada prometa de más. */
const datos = crudo as unknown as Datos, REGLAS = datos.reglas, por = (f: Fila[], id: string) => f.find((x) => x.r.id === id), HOY = "2026-12-29";
const casa = (e: Partial<Estado>) => calcular(REGLAS, familia({ ...nuevo(), ...e })), contexto = (c: Partial<Contexto> = {}): Contexto => ({ datos, tengo: {}, hoy: HOY, conDialisis: false, ...c });
const COND = CONDICIONES.flatMap(([, l]) => l.map(([id]) => id));
type Doc = { documentoKit(a: { nonce: string; sitio: string; tarjeta: string; hoy: string }): string; TITULO: string; DESCRIPCION: string };
/** El documento lleva «server-only», que afuera de Next no se deja importar: se arma igual que el programa, sin esa línea. */
let doc: Doc;
test.beforeAll(async () => {
    const { build } = await import("esbuild"), { outputFiles } = await build({ entryPoints: ["src/modules/emergencia/kit/documento.ts"], bundle: true, write: false, format: "esm", platform: "node", tsconfig: "tsconfig.json", logLevel: "error", alias: { "server-only": "./tests/e2e/datos/nada.js" } });
    doc = (await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0]!.contents).toString("base64")}`)) as Doc;
});
const documento = (hoy = HOY) => doc.documentoKit({ nonce: "abc", sitio: "https://devnico.cl", tarjeta: "https://devnico.cl/tarjetas/emergencia-kit.jpg", hoy }), limpio = (h: string) => h.replace(/<(style|script)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n))).replace(/\s+/g, " ");

test("los casos de la investigación dan lo mismo", () => {
    expect(guardadas.version, "las reglas y los casos son de la misma edición").toBe(datos.version);
    for (const c of guardadas.casos) for (const [id, v] of Object.entries(c.espera)) expect(total(REGLAS.find((r) => r.id === id)!, c.entrada as Familia, c.entrada.dias), `${c.nombre}: ${id}`).toBe(v);
});

test("el ejemplo hecho a mano: dos adultos, una persona con concentrador, una guagua y un gato", () => {
    const { entrada, a_mano, totales } = guardadas.ejemplo, f = calcular(REGLAS, entrada as Familia);
    for (const [id, v] of Object.entries(a_mano)) expect(por(f, id)?.casa, id).toBe(v);
    expect(litros(f)).toBe(totales.agua_l); expect(bidones(litros(f))).toBe(totales.bidones_6l); expect(f.filter((x) => x.r.grupo === "comida" && x.r.unidad === "kg").reduce((s, x) => s + x.casa!, 0)).toBeCloseTo(totales.comida_kg, 6);
    // La misma familia, anotada en la página.
    const e: Partial<Estado> = { personas: 3, guaguas: 1, gatos: 1, toma: "hervido", cond: { concentrador: 1 }, oxigeno: { flujo: 2, horas: 24, watts: 300 } };
    expect(familia({ ...nuevo(), ...e })).toMatchObject({ dias: 3, persona: 4, guagua: 1, guagua_polvo_hervido: 1, oxigeno: 1, concentrador: 1, gato: 1, parametros: { flujo_lpm: 2, horas_dia: 24, potencia_w: 300 } }); expect(litros(casa(e))).toBe(110.5);
});

test("familias al azar: la casa y la mochila dan lo mismo que la cuenta de referencia", () => {
    const azar = guardadas.azar as unknown as [Familia, Record<string, [number, number]>][]; expect(azar.length).toBeGreaterThan(100); let n = 0;
    for (const [e, sale] of azar) {
        const f = calcular(REGLAS, e); expect(f.map((x) => x.r.id).sort(), JSON.stringify(e)).toEqual(Object.keys(sale).sort());
        for (const x of f) { const [a, b] = sale[x.r.id]!; expect(x.casa, `${x.r.id} en ${JSON.stringify(e)}`).toBeCloseTo(a, 4); expect(x.mochila, `${x.r.id} de la mochila en ${JSON.stringify(e)}`).toBeCloseTo(b, 4); n += 2; }
    }
    expect(n).toBeGreaterThan(10_000);
});

test("quien se dializa resta: no suma agua para beber, no lleva una cifra y se cita a la National Kidney Foundation", () => {
    const dos = casa({ personas: 2 }), con = casa({ personas: 2, cond: { dialisis: 1 } });
    expect(por(dos, "agua_beber")!.casa).toBe(12); expect(por(con, "agua_beber")!.casa).toBe(6); expect(litros(con)).toBe(litros(dos) - 6); expect(kilosDeAguaEnMochila(con)).toBe(kilosDeAguaEnMochila(dos) - 2);
    expect(con.filter((x) => deLista(x) || deMochila(x)).map((x) => x.r.id)).not.toContain("agua_dialisis"); expect(segunda(por(con, "agua_beber")!, {}, contar("dialisis", familia({ ...nuevo(), personas: 2, cond: { dialisis: 1 } })) > 0)).toContain("Sin contar a quien se dializa");
    const sola = casa({ cond: { dialisis: 1 } }); expect(por(sola, "agua_beber")).toBeUndefined(); expect(marcha(sola, {})).toMatch(/^Agua para cocinar y aseo: sin marcar\. Faltan \d+ cosas\.$/);
    const t = TRAMITES.find((x) => x.id === "dialisis")!; expect(`${t.n} ${t.d}`).not.toMatch(/\d/); expect(t.d).toContain("su centro le dice cuánto"); expect(tramite(t, 0, contexto())).toContain("National Kidney Foundation");
});

test("con concentrador se dice que el kit no alcanza y los dos trámites van primero", () => {
    expect(CONCENTRADOR).toMatch(/^Este kit no cubre tres días/); expect(TRAMITES.slice(0, 2).map((t) => t.id)).toEqual(["electro", "cilindro"]);
    const f = casa({ cond: { concentrador: 1 } }); expect(TRAMITES.filter((t) => t.si.some((k) => contar(k, familia({ ...nuevo(), cond: { concentrador: 1 } })) > 0)).map((t) => t.id)).toEqual(["electro", "cilindro"]);
    expect(por(f, "oxigeno_respaldo")!.casa, "sin su flujo no se inventa una cifra").toBeNull(); expect(f.filter(deLista).map((x) => x.r.id)).not.toContain("oxigeno_respaldo"); expect(f.filter(deLista).map((x) => x.r.id)).not.toContain("energia_concentrador");
});

test("cada regla tiene su texto y su fuente; las tiendas nunca reciben una condición de salud", () => {
    expect(Object.keys(TEXTOS).sort()).toEqual(REGLAS.map((r) => r.id).filter((id) => !["agua_dialisis", "oxigeno_respaldo", "energia_concentrador"].includes(id)).sort());
    const citadas = [...REGLAS.flatMap((r) => [...r.fuentes, ...(r.precio ? [r.precio.fuente] : [])]), ...TRAMITES.flatMap((t) => t.fuentes), ...DIFIEREN.flatMap((x) => x.fuentes)];
    for (const r of REGLAS) expect(r.fuentes.length, r.id).toBeGreaterThan(0);
    for (const id of citadas) { expect(datos.fuentes[id], id).toBeDefined(); expect(datos.fuentes[id]![1], id).toMatch(/^https?:\/\//); }
    expect(new Set(citadas).size, "no se guarda una fuente que nadie cita").toBeGreaterThan(50);
    for (const r of REGLAS) {
        const x = TEXTOS[r.id]; if (!x?.b) continue;
        expect(x.t, r.id).toMatch(/^[jstef]+$/); expect(x.b).not.toMatch(/diabet|insulin|diálisis|oxígeno|adulto|gluten|celíac|alerg|fórmula|menstru|higiénicas|embaraz|lactancia/i);
        // Lo que solo sale por una condición de salud no lleva enlace a ninguna tienda. El agua sí: la palabra es la misma para todos.
        if (r.grupo !== "agua") expect([r.cuenta, ...(r.activa ?? [])].filter((k) => (COND as string[]).includes(k)), r.id).toEqual([]);
    }
    expect(Object.values(TIENDAS).map(([n]) => n)).toEqual(["Jumbo", "Santa Isabel", "Tottus", "Easy", "Falabella"]);
});

test("ningún texto promete de más", () => {
    for (const mala of ["Es seguro", "un lugar segura", "estás a salvo", "sin peligro", "garantiza", "Kit completo", "estás preparado"]) expect(mala).toMatch(PROHIBIDAS); for (const buena of ["asegura la jaula", "Dinero en efectivo", "comida completa"]) expect(buena).not.toMatch(PROHIBIDAS);
    const programa = readFileSync("src/modules/emergencia/kit/cliente/kit.ts", "utf8"), f = casa({ personas: 4, guaguas: 1, gatos: 1, toma: "desechable", papilla: true, cond: Object.fromEntries(COND.map((k) => [k, 1])) }).filter(deLista);
    const textos = [...Object.values(TEXTOS).flatMap((x) => [x.n, x.d ?? "", x.b ?? "", x.s ?? ""]), ...CONDICIONES.flatMap(([g, l]) => [g, ...l.map(([, d]) => d)]), ...TOMAS.map(([, d]) => d), ...TRAMITES.flatMap((t) => [t.n, t.d]), ...DIFIEREN.map((x) => x.t), CONCENTRADOR, SIN_PRUEBA, PRECIOS,
        ...[...programa.matchAll(/"([^"\n]*[ .][^"\n]*)"|`([^`]*)`/g)].map((m) => m[1] ?? m[2]!), limpio(documento()), doc.TITULO, doc.DESCRIPCION, ...f.map((x) => limpio(fila(x, contexto()))), marcha(f, {}), marcha(f, Object.fromEntries(f.map((x) => [x.r.id, x.casa ?? TODO]))), recordatorio(new Date(), "https://devnico.cl/emergencia/kit")];
    for (const t of textos) expect(t).not.toMatch(PROHIBIDAS);
    expect(textos.join(" ")).not.toContain("·"); expect(limpio(documento())).toContain("Todavía no las revisa una persona de salud."); expect(textos.join(" "), "ningún voseo").not.toMatch(/\b(?:tenés|podés|querés|marcá|elegí|anotá|vos)\b/i);
});

test("diálisis, oxígeno, insulina y guagua: las cifras son las de su fuente", () => {
    const cifras = (id: string) => (TEXTOS[id]!.d ?? "").match(/\d+/g) ?? [];
    // FDA: hasta 28 días entre 59 y 86 °F (15 y 30 °C). El resto no lleva cifras escritas con números.
    expect(cifras("insulina_insumos")).toEqual(["15", "30", "28"]); expect(cifras("formula_polvo")).toEqual(["900"]); for (const id of ["insulina_frio", "comida_dialisis", "agua_guagua_hervido", "agua_guagua_desechable", "vasos", "gas_guagua", "colados", "panales"]) expect(cifras(id), id).toEqual([]);
    for (const [id, a] of [["insulina_insumos", /Pregunta a su equipo de salud/], ["formula_polvo", /pregunta en su control/], ["comida_dialisis", /su centro de diálisis/], ["agua_lactancia", /Pregunta a tu matrona/]] as const) expect(TEXTOS[id]!.d, id).toMatch(a);
    expect(TRAMITES.find((t) => t.id === "cilindro")!.d).toMatch(/su médico/); expect(TRAMITES.find((t) => t.id === "vaso")!.d).toMatch(/pregunta hoy a su médico/); expect(limpio(documento())).toContain("pregunta primero a su equipo de salud");
});

test("los precios llevan fuente y fecha, son de clase A o B, y a los 60 días desaparecen", () => {
    const con = REGLAS.filter((r) => r.precio); expect(con.length).toBeGreaterThan(8); for (const r of con) { expect(["A", "B"]).toContain(r.precio!.clase); expect(r.precio!.min).toBeLessThanOrEqual(r.precio!.max); }
    const p = { clase: "B", min: 1, max: 2, por: "x", fuente: "sernac", fecha: "2026-10-30" } as const; expect(vigente(p, "2026-12-29")).toBe(true); expect(vigente(p, "2026-12-30")).toBe(false);
    const f = por(casa({}), "agua_beber")!; expect(limpio(nombre(f, contexto()))).toContain("$1.840 a $2.050 por bidón de 6 L. SERNAC, 22-12-2026"); expect(nombre(f, contexto({ hoy: "2027-02-21" }))).not.toContain("$");
    // La linterna se cotizó en agosto: ya no se muestra.
    expect(nombre(por(casa({}), "linterna")!, contexto())).not.toContain("$");
    const montos = (h: string) => h.match(/\$\d/g)?.length ?? 0, h = documento(); expect(montos(h)).toBeGreaterThan(10); expect(montos(h), "un monto aparece solo como rango de un ítem: no hay totales").toBe((h.match(/class="precio"/g)?.length ?? 0) * 2); expect(montos(documento("2027-03-01"))).toBe(0);
});

test("ningún peso estimado: solo el del agua", () => {
    expect(readFileSync("src/modules/emergencia/kit/datos.json", "utf8")).not.toContain("peso_g"); expect(agua(casa({ personas: 2 }), {})).toContain("Pesan 24 kilos."); expect(pesoAgua(casa({ personas: 2 }))).toBe("Solo el agua pesa 4 kilos."); expect(limpio(documento()).match(/\bpesa[n]? /gi)).toHaveLength(3);
});

test("lo marcado guarda cuánto había: si la casa crece o son más días, vuelve a faltar", () => {
    const uno = casa({ personas: 2 }), tengo = { agua_beber: 12, linterna: 1, radio: TODO }; expect(loTiene(por(uno, "agua_beber")!, tengo)).toBe(true); expect(marcha(uno, tengo)).toBe(`Agua para beber: alcanza para 3 días. Faltan ${uno.filter(deLista).length - 3} cosas.`);
    const mas = casa({ personas: 2, dias: 7 }), a = por(mas, "agua_beber")!; expect(loTiene(a, tengo)).toBe(false); expect(alcanza(a, tengo)).toBe(3); expect(segunda(a, tengo, false)).toBe("Tienes 12 L y faltan 16 L"); expect(marcha(mas, tengo)).toMatch(/^Agua para beber: alcanza para 3 días\./);
    expect(delGrupo(mas, 1, tengo).map((x) => x.r.id)).toContain("agua_beber"); expect(yaEstan(mas, tengo).map((x) => x.r.id)).toEqual(["linterna", "radio"]); expect(marcha(uno, { agua_beber: 2 })).toMatch(/alcanza para menos de un día/);
    const todo = Object.fromEntries(uno.map((x) => [x.r.id, x.casa ?? TODO])); expect(marcha(uno, todo)).toBe("Agua para beber: alcanza para 3 días. Marcaste todo lo de la lista. Revísala cada seis meses."); expect(agua(uno, todo)).not.toContain("<i></i>"); expect(agua(uno, { agua_beber: 6 }).match(/class="si"/g)).toHaveLength(1);
    expect(marcha(casa({ guaguas: 1, toma: "hervido" }), {})).toMatch(/La de la guagua: sin marcar\./);
});

test("las cantidades se leen bien", () => {
    expect([num(1840), num(2.5), num(1234567.25), num(0.4), num(110.5)]).toEqual(["1.840", "2,5", "1.234.567,25", "0,4", "110,5"]);
    const f = casa({ personas: 2, gatos: 1, cond: { cronicos: 1, dialisis: 1, incontinencia: 1 } }), c = (id: string) => cuanto(por(f, id)!);
    expect([c("remedios"), c("comida_dialisis"), c("comida_mascota"), c("pilas"), c("comida_cereales"), c("agua_mascota"), c("panal_adulto"), c("fosforos")]).toEqual(["14 días", "6 días", "7 días", "2 paquetes", "1 kg", "2,5 L", "7 días", "1 caja"]);
    expect(columna(por(f, "documentos")!), "un «1» suelto no dice nada").toBe(""); expect(columna(por(f, "muda")!)).toBe("2"); expect(segunda(por(casa({ personas: 3 }), "muda")!, { muda: 1 }, false)).toBe("Tienes 1 y faltan 2");
    expect(quienes({ personas: 3, guaguas: 1, gatos: 1, perros: 0, dias: 7 })).toBe("Para 3 personas, 1 guagua y 1 gato, 7 días.");
    // Todo lo que puede salir tiene nombre y cantidad legibles, para una casa con cada condición.
    for (const toma of ["pecho", "hervido", "desechable"] as const) for (const dias of [3, 7, 14] as const) for (const x of casa({ dias, personas: 5, guaguas: 2, gatos: 1, perros: 2, toma, papilla: true, cond: Object.fromEntries(COND.map((k) => [k, 2])) }).filter(deLista)) expect(limpio(fila(x, contexto())), x.r.id).not.toMatch(/undefined|null|NaN|Infinity/);
});

test("lo anotado se lee aunque venga malo, y nadie tiene más condiciones que personas", () => {
    for (const malo of [null, "", "{", "[]", "3", '"x"', "null", '{"personas":"9","dias":5,"cond":[1],"tengo":null,"oxigeno":7}', '{"cond":{"inventada":3,"__proto__":2},"tengo":{"<b>":1,"pilas":"2","radio":null}}']) expect(lee(malo), String(malo)).toEqual(nuevo());
    expect(lee('{"personas":99,"guaguas":-3,"dias":14,"cond":{"insulina":40},"oxigeno":{"flujo":900,"horas":12},"tengo":{"agua_beber":6,"radio":-1,"pilas":-4}}')).toEqual({ ...nuevo(), personas: LIMITES.personas[1], dias: 14, cond: { insulina: 15 }, oxigeno: { horas: 12 }, tengo: { agua_beber: 6, radio: -1 } });
    const e: Estado = { ...nuevo(), personas: 2, cond: { insulina: 5, auto: 4 } }; expect(cuantas(e, "insulina")).toBe(2); expect(cuantas(e, "auto")).toBe(1); expect(lee(JSON.stringify(e))).toEqual(e);
    expect(familia({ ...nuevo(), guaguas: 1, toma: "pecho" })).toMatchObject({ persona: 2, guagua: 1, guagua_pecho: 1, lactancia: 1 }); expect(faltaLaToma({ ...nuevo(), guaguas: 1 })).toBe(true); expect(faltaLaToma(nuevo())).toBe(false);
});

test("sin JavaScript se lee la lista para una persona y tres días", () => {
    const h = documento(), t = limpio(h), f = casa({}); for (const x of f.filter(deLista)) expect(t, x.r.id).toContain(TEXTOS[x.r.id]!.n);
    expect(t).toContain("12 litros de agua"); expect(t).toContain("Para una persona y tres días."); expect(h).toContain(`href="${COTIZADOR}"`);
    expect(`${doc.TITULO} | devnico.cl`.length).toBeLessThanOrEqual(62); expect(doc.DESCRIPCION.length).toBeGreaterThan(70); expect(doc.DESCRIPCION.length).toBeLessThanOrEqual(160);
    expect(h, "sin guiones en los atributos: la política del sitio los bloquea").not.toMatch(/\son[a-z]+=/); expect(h.match(/<script(?! nonce="abc")/g)).toBeNull(); expect(gzipSync(h).length).toBeLessThan(16_000);
    // El orden acordado.
    const orden = ["¿Quiénes son?", "¿Alguien necesita algo especial?", "Antes de comprar", "Gratis, hoy", "Tu lista", "Primero", "Después", "Si te alcanza", "Para llevar si hay que salir", "Fuentes y en qué difieren"].map((x) => t.indexOf(x)); expect(orden).not.toContain(-1); expect([...orden].sort((a, b) => a - b)).toEqual(orden);
    for (const a of h.match(/<a [^>]*(?:jumbo|santaisabel|tottus|easy|falabella)[^>]*>/g)!) expect(a).toContain('rel="noreferrer"'); expect(h).not.toMatch(/ahumada|salcobrand/i);
});

test("los identificadores no dicen de qué condición se trata", () => {
    const h = documento() + casa({ personas: 3, guaguas: 1, toma: "hervido", cond: Object.fromEntries(COND.map((k) => [k, 1])) }).filter(deLista).map((x) => fila(x, contexto())).join("") + TRAMITES.map((t, i) => tramite(t, i, contexto())).join("");
    const ids = [...h.matchAll(/ (?:id|for|data-[a-z]+|class)="([^"]+)"/g)].flatMap((m) => m[1]!.split(" ")); expect(ids.length).toBeGreaterThan(200); expect(ids.filter((x) => (COND as string[]).includes(x))).toEqual([]); expect(ids.join(" ")).not.toMatch(/insulina|dialisis|oxigeno|embaraz|cronic|incontin|menstru/);
    const unicos = [...documento().matchAll(/ id="([^"]+)"/g)].map((m) => m[1]); expect(new Set(unicos).size).toBe(unicos.length);
});

test("el recordatorio cae en seis meses, en un día que existe, y se deja leer por un calendario", () => {
    for (const [d, sale] of [[new Date(2026, 11, 29), [2027, 5, 28]], [new Date(2026, 7, 31), [2027, 1, 28]], [new Date(2027, 2, 5), [2027, 8, 5]]] as const) { const s = enSeisMeses(d); expect([s.getFullYear(), s.getMonth(), s.getDate()]).toEqual([...sale]); }
    const t = recordatorio(new Date(2026, 11, 29, 10), "https://devnico.cl/emergencia/kit"), l = t.split("\r\n"); expect(t).not.toMatch(/[^\r]\n/); for (const x of l) expect(Buffer.byteLength(x)).toBeLessThanOrEqual(75);
    const junto = t.replace(/\r\n /g, ""); expect(junto).toContain("DTSTART;VALUE=DATE:20270628"); expect(junto).toContain("DTEND;VALUE=DATE:20270629"); expect(junto).toContain("SUMMARY:Cambiar el agua del kit de emergencia"); expect(junto.match(/BEGIN:/g)).toHaveLength(3); expect(junto.match(/END:/g)).toHaveLength(3); expect(l.at(-1)).toBe("");
});

test("el programa publicado es el que sale de su código, y pesa menos de 40 KB", async () => {
    const { compila } = (await import("../../scripts/emergencia/armar.mjs" as string)) as { compila: (cual: string) => Promise<Uint8Array> }, b = Buffer.from(await compila("kit"));
    expect(b.equals(readFileSync("public/emergencia/kit.js")), "correr node scripts/emergencia/armar.mjs").toBe(true); expect(version.kit).toBe(createHash("sha256").update(b).digest("hex").slice(0, 12)); expect(gzipSync(b).length).toBeLessThan(40_000);
    expect(documento()).toContain(`/emergencia/kit.js?v=${version.kit}`); const t = b.toString(); expect(t).not.toMatch(/sendBeacon|analytics|location\.(?:hash|search)\s*=|pushState|replaceState|document\.cookie/);
});

/** Un service worker con la red y las cachés de mentira: alcanza para ver qué guarda y qué entrega. */
function sw(red: (ruta: string) => Response | undefined) {
    const cachés = new Map<string, Map<string, Response>>(), clave = (k: unknown) => { const u = new URL(typeof k === "string" ? k : (k as Request).url, "https://devnico.cl"); return u.pathname + u.search; }, orden: string[] = [];
    const abre = (n: string) => { const m = cachés.get(n) ?? new Map<string, Response>(); cachés.set(n, m); return { match: async (k: unknown) => m.get(clave(k))?.clone(), put: async (k: unknown, r: Response) => { orden.push(clave(k)); m.set(clave(k), r); }, add: async (k: unknown) => { const r = red(clave(k)); if (!r) throw new TypeError("sin red"); orden.push(clave(k)); m.set(clave(k), r); }, keys: async () => [...m.keys()].map((x) => ({ url: `https://devnico.cl${x}` })), delete: async (k: unknown) => m.delete(clave(k)) }; };
    const oyentes: Record<string, (e: unknown) => void> = {}, espera: Promise<unknown>[] = [];
    runInNewContext(readFileSync("public/sw.js", "utf8"), { self: { location: { origin: "https://devnico.cl" }, addEventListener: (t: string, f: (e: unknown) => void) => { oyentes[t] = f; } }, URL, Response, Request, Headers, console, setTimeout, clearTimeout, AbortController, Promise,
        caches: { open: async (n: string) => abre(n), has: async (n: string) => cachés.has(n), keys: async () => [...cachés.keys()], match: async (k: unknown) => { for (const m of cachés.values()) { const r = m.get(clave(k)); if (r) return r.clone(); } return undefined; } },
        fetch: async (q: unknown) => { const r = red(clave(q)); if (!r) throw new TypeError("sin red"); return Object.defineProperty(r, "type", { value: "basic" }); } });
    return { cachés, orden, abre, async pide(ruta: string) { let r: Promise<Response> | undefined; oyentes.fetch!({ request: { method: "GET", mode: "navigate", url: `https://devnico.cl${ruta}`, headers: new Headers({ accept: "text/html" }) }, respondWith: (x: Promise<Response>) => { r = x; }, waitUntil: (x: Promise<unknown>) => { espera.push(x); } }); const s = await r!; await Promise.allSettled(espera); return s; } };
}
test("el service worker guarda el programa antes que la página, abre sin internet y no bota lo de la otra página", async () => {
    let edicion = "a1", hay = true; const html = (p: string) => `<title>x</title><script src="/emergencia/${p}.js?v=${edicion}"></script>`;
    const s = sw((r) => (!hay ? undefined : r === "/emergencia" ? new Response(html("cerca")) : r === "/emergencia/kit" ? new Response(html("kit")) : r.startsWith("/emergencia/") ? new Response("programa") : r === "/offline.html" ? new Response("<!-- guardadas -->") : undefined));
    await s.pide("/emergencia"); await s.pide("/emergencia/kit"); expect(s.orden).toEqual(["/emergencia/cerca.js?v=a1", "/emergencia", "/emergencia/kit.js?v=a1", "/emergencia/kit"]);
    edicion = "b2"; await s.pide("/emergencia/kit"); expect([...s.cachés.get("emergencia")!.keys()].sort()).toEqual(["/emergencia", "/emergencia/cerca.js?v=a1", "/emergencia/kit", "/emergencia/kit.js?v=b2"]);
    await s.abre("portfolio-static-v12").put("/offline.html", new Response("<!-- guardadas -->")); hay = false; expect(await (await s.pide("/emergencia/kit")).text()).toContain("kit.js?v=b2"); expect(await (await s.pide("/emergencia/kit.js?v=b2")).text()).toBe("programa");
    const otra = await (await s.pide("/contacto")).text(); expect(otra).toContain('href="/emergencia"'); expect(otra).toContain('href="/emergencia/kit"');
});
