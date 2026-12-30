import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { alcanza, bidones, calcular, contar, deLista, deMochila, kilosDeAguaEnMochila, litros, loTiene, TODO, total, vigente, type Datos, type Familia, type Fila } from "../../src/modules/emergencia/kit/cuenta";
import crudo from "../../src/modules/emergencia/kit/datos.json" with { type: "json" };
import { calza, cuantas, faltaLaToma, familia, lee, limpia, LIMITES, nuevo, numero, preguntaDieta, variasConOxigeno, type Estado } from "../../src/modules/emergencia/kit/estado";
import { enSeisMeses, recordatorio } from "../../src/modules/emergencia/kit/recordatorio";
import { CONCENTRADOR, CONDICIONES, COTIZADOR, DIFIEREN, NO_BASTA, OTRA_DIETA, OXIGENO_PORTATIL, PRECIOS, PROHIBIDAS, SALUD_LEIDA, SIN_PRUEBA, TEXTOS, TIENDAS, TOMAS, TRAMITES } from "../../src/modules/emergencia/kit/textos";
import { COSAS } from "../../src/modules/emergencia/escenas/cosas";
import { dibujoDe, ORDEN } from "../../src/modules/emergencia/kit/dibujos";
import { agua, beber, columna, cuanto, delGrupo, enLista, equipaje, fila, marcha, mochila, nombre, num, oxigeno, pesoAgua, porLugar, quienes, segunda, SIN_TOMA, tramite, yaEstan, type Contexto } from "../../src/modules/emergencia/kit/vista";
import version from "../../src/modules/emergencia/version.json" with { type: "json" };
import guardadas from "./datos/kit-familias.json" with { type: "json" };

/**
 * /emergencia/kit: que la cuenta sea la de la investigación, que las condiciones también resten y que nada prometa de más.
 * Las reglas y la cuenta de referencia están en scripts/emergencia/kit/ (reglas.json y calcula.py). kit-familias.json sale de familias.py, en la misma carpeta.
 */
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
    const t = TRAMITES.find((x) => x.id === "dialisis")!; expect(`${t.n} ${t.d}`.match(/\d+/g), "los insumos para dializarse en la casa: «five-to-seven–day supply», CMS").toEqual(["5", "7"]); expect(t.fuentes).toContain("cms_dialisis"); expect(t.d).toContain("su centro le dice cuánto"); expect(tramite(t, 0, contexto())).toContain("National Kidney Foundation");
});

const COMUN = ["comida_cereales", "comida_verduras", "comida_fruta", "comida_lacteos", "comida_proteina", "comida_grasas"], kilos = (f: Fila[]) => COMUN.map((id) => por(f, id)?.casa ?? 0);
test("quien se dializa y además marca otra dieta se cuenta una vez: nadie más de la casa se queda sin comida", () => {
    const dos = { dialisis: 1, dieta_especial: 1 };
    for (const personas of [2, 3, 5]) {
        const f = casa({ personas, cond: dos }); expect(kilos(f), `${personas} personas`).toEqual(kilos(casa({ personas: personas - 1 }))); expect(por(f, "comida_apta"), "la comida que le da su centro no se dobla").toBeUndefined(); expect(por(f, "comida_dialisis")!.n).toBe(1);
        // Si es otra persona, cada una resta lo suyo.
        const otra = casa({ personas, cond: dos, otraDieta: true }); expect(kilos(otra)).toEqual(personas > 2 ? kilos(casa({ personas: personas - 2 })) : COMUN.map(() => 0)); expect(por(otra, "comida_apta")!.n).toBe(1);
    }
    expect(kilos(casa({ personas: 4, cond: { dialisis: 1, dieta_especial: 2 } })), "dos con otra dieta: una es quien se dializa").toEqual(kilos(casa({ personas: 2 })));
    // Se pregunta solo si puede ser otra: quien vive sola no tiene que responder nada.
    const pregunta = (e: Partial<Estado>) => preguntaDieta({ ...nuevo(), ...e }); expect(pregunta({ personas: 2, cond: dos })).toBe(true); expect(pregunta({ cond: dos })).toBe(false); expect(pregunta({ personas: 2, cond: { dialisis: 1 } })).toBe(false); expect(kilos(casa({ cond: dos, otraDieta: true })), "sola, aunque quede marcado").toEqual(COMUN.map(() => 0)); expect(por(casa({ cond: dos, otraDieta: true }), "comida_apta")).toBeUndefined();
});

test("quien se dializa y amamanta no recibe agua extra para beber, salvo que puedan ser dos personas", () => {
    const amamanta = (e: Partial<Estado>) => por(casa(e), "agua_lactancia")?.casa ?? 0;
    expect(amamanta({ cond: { dialisis: 1, lactancia: 1 } })).toBe(0); expect(litros(casa({ cond: { dialisis: 1, lactancia: 1 } }))).toBe(6); expect(amamanta({ cond: { dialisis: 1 }, guaguas: 1, toma: "pecho" })).toBe(0);
    expect(amamanta({ personas: 2, cond: { dialisis: 1, lactancia: 1 } })).toBe(3); expect(amamanta({ personas: 2, cond: { dialisis: 2, lactancia: 1 } })).toBe(0); expect(amamanta({ cond: { lactancia: 1 } })).toBe(3); expect(TRAMITES.find((x) => x.id === "dialisis")!.d).toContain("Cuéntales si además amamanta");
});

test("la comida de quien se dializa dice para cuántos de los días elegidos alcanza", () => {
    const dice = (dias: Estado["dias"], personas = 1) => segunda(por(casa({ dias, personas, cond: { dialisis: personas } }), "comida_dialisis")!, {}, true);
    expect(dice(3)).toBe(""); expect(dice(7)).toBe("Alcanza para 6 de los 7 días: pregunta a su centro por el resto"); expect(dice(14, 2)).toBe("Alcanza para 6 de los 14 días: pregunta a su centro por el resto. Para 2 personas");
});

test("el oxígeno: la cuenta es de una persona, usa solo lo que escribió y sale en «Para llevar»", () => {
    const dice = (e: Partial<Estado>) => { const x = { ...nuevo(), ...e }; return oxigeno(REGLAS, familia(x), variasConOxigeno(x)); }, datosDe = { flujo: 2, horas: 24, watts: 300 };
    expect(dice({ cond: { concentrador: 1 }, oxigeno: datosDe })).toBe("En 3 días son 8.640 litros de oxígeno y 21,6 kWh de electricidad. Dales esa cifra a la empresa y a su médico.");
    for (const e of [{ personas: 2, cond: { concentrador: 1, cilindro: 1 } }, { personas: 3, cond: { concentrador: 2 } }]) expect(dice({ ...e, oxigeno: datosDe })).toBe("En 3 días son 8.640 litros de oxígeno y 21,6 kWh de electricidad para una persona. Dales esa cifra a la empresa y a su médico. Si son dos, saca la cuenta de cada una con su flujo.");
    expect(dice({ cond: { concentrador: 1, cilindro: 1 }, oxigeno: datosDe }), "si vive sola, es la misma").not.toContain("Si son dos"); expect(dice({ cond: { concentrador: 1 }, oxigeno: { horas: 24, watts: 1200 } }), "los kWh no dependen del flujo").toBe("En 3 días son 86,4 kWh de electricidad. Dales esa cifra a la empresa y a su médico."); expect(dice({ cond: { concentrador: 1 }, oxigeno: { watts: 300 } })).toBe("");
    for (const k of ["concentrador", "cilindro"]) expect(mochila(casa({ cond: { [k]: 1 } }), true), k).toContain(OXIGENO_PORTATIL); expect(mochila(casa({}), true)).not.toContain(OXIGENO_PORTATIL); expect(mochila(casa({ cond: { cilindro: 1 } }), false)).not.toContain(OXIGENO_PORTATIL);
});

test("los números se leen como se escriben en Chile, y el que no calza no se cambia por otro", () => {
    for (const [t, v] of [["1.200", 1200], ["1200", 1200], ["1.234.567,5", 1234567.5], ["2,5", 2.5], ["2.5", 2.5], ["0.5", 0.5], ["6 litros", 6], ["6L", 6], ["10,5 l", 10.5], ["300 W", 300], ["24 horas", 24], ["2 lpm", 2], [" 8 ", 8], ["0", 0], ["", undefined], ["  ", undefined]] as const) expect(numero(t), t).toBe(v);
    for (const t of ["seis", "1.20.0", "2-3", "1 2", "-4", "1,2,3", "litros"]) expect(numero(t), t).toBeNaN();
    // Lo que la página escribe en el campo, lo lee igual.
    for (const v of [0.4, 2, 2.5, 12, 300, 999, 1000, 1200, 1250, 2000, 9999, 12500.25, 1234567]) expect(numero(num(v)), num(v)).toBe(v);
    expect([calza("flujo", 15), calza("flujo", 20), calza("flujo", 0), calza("horas", 24), calza("horas", 25), calza("watts", 1200), calza("watts", 1.2), calza("watts", NaN)]).toEqual([true, false, false, true, false, true, false, false]);
});

test("al quitar una condición no queda guardado nada de ella", () => {
    const con = (e: Partial<Estado>) => { const x = { ...nuevo(), ...e }; limpia(x, REGLAS); return x; }, tengo = { agua_beber: 6, linterna: 1, "t:electro": 1, "t:cilindro": 1, "t:dialisis": 1, insulina_insumos: 1, comida_dialisis: 1, panales: 43 };
    expect(con({ oxigeno: { flujo: 2, horas: 24, watts: 300 }, otraDieta: true, tengo: { ...tengo } })).toMatchObject({ oxigeno: {}, otraDieta: false, tengo: { agua_beber: 6, linterna: 1 } }); expect(Object.keys(con({ tengo: { ...tengo } }).tengo)).toEqual(["agua_beber", "linterna"]);
    expect(con({ cond: { concentrador: 1 }, oxigeno: { flujo: 2, watts: 300 }, tengo: { ...tengo } })).toMatchObject({ oxigeno: { flujo: 2, watts: 300 }, tengo: { "t:electro": 1, "t:cilindro": 1 } }); expect(con({ cond: { cilindro: 1 }, oxigeno: { flujo: 2, watts: 300 } }).oxigeno).toEqual({ flujo: 2 });
    // Lo que sigue teniendo dueño se queda, y lo de la casa no se toca aunque hoy no salga en la lista.
    expect(con({ personas: 2, guaguas: 1, toma: "hervido", cond: { dialisis: 1, insulina: 1, dieta_especial: 1 }, otraDieta: true, tengo: { ...tengo } })).toMatchObject({ otraDieta: true, tengo: { insulina_insumos: 1, comida_dialisis: 1, panales: 43, "t:dialisis": 1 } });
});

test("con concentrador se dice que el kit no alcanza y los dos trámites van primero", () => {
    expect(CONCENTRADOR).toMatch(/^Este kit no cubre tres días/); expect(CONCENTRADOR, "los nombra: debajo puede haber más trámites").toMatch(/inscribir a quien lo usa como electrodependiente y pedir un cilindro de respaldo\.$/); expect(TRAMITES.slice(0, 2).map((t) => t.id)).toEqual(["electro", "cilindro"]);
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
    const textos = [...Object.values(TEXTOS).flatMap((x) => [x.n, x.d ?? "", x.b ?? "", x.s ?? "", x.v ?? ""]), ...CONDICIONES.flatMap(([g, l]) => [g, ...l.map(([, d]) => d)]), ...TOMAS.map(([, d]) => d), ...TRAMITES.flatMap((t) => [t.n, t.d]), ...DIFIEREN.map((x) => x.t), CONCENTRADOR, SIN_PRUEBA, PRECIOS, OTRA_DIETA, OXIGENO_PORTATIL, SIN_TOMA, equipaje(1), equipaje(2),
        ...[...programa.matchAll(/"([^"\n]*[ .][^"\n]*)"|`([^`]*)`/g)].map((m) => m[1] ?? m[2]!), limpio(documento()), doc.TITULO, doc.DESCRIPCION, ...f.map((x) => limpio(fila(x, contexto()))), marcha(f, {}), marcha(f, Object.fromEntries(f.map((x) => [x.r.id, x.casa ?? TODO]))), recordatorio(new Date(), "https://devnico.cl/emergencia/kit")];
    for (const t of textos) expect(t).not.toMatch(PROHIBIDAS);
    expect(textos.join(" ")).not.toContain("·"); expect(limpio(documento())).toContain("Todavía no las revisa una persona de salud."); expect(textos.join(" "), "ningún voseo").not.toMatch(/\b(?:tenés|podés|querés|marcá|elegí|anotá|vos)\b/i);
});

test("diálisis, oxígeno, insulina y guagua: las cifras son las de su fuente", () => {
    const cifras = (id: string) => (TEXTOS[id]!.d ?? "").match(/\d+/g) ?? [];
    // FDA: hasta 28 días entre 59 y 86 °F (15 y 30 °C), y en una bomba se bota sobre 98,6 °F (37 °C). El resto no lleva cifras escritas con números.
    expect(cifras("insulina_insumos")).toEqual(["15", "30", "28", "37"]); expect(cifras("formula_polvo")).toEqual(["900"]);
    // Los 14 litros de la regla, separados: lo que se mezcla y lo del aseo.
    expect(cifras("agua_guagua_desechable")).toEqual(["2", "12"]); expect(REGLAS.find((r) => r.id === "agua_guagua_desechable")!.cantidad).toEqual([14, 1]); for (const id of ["insulina_frio", "comida_dialisis", "agua_guagua_hervido", "vasos", "gas_guagua", "colados", "panales"]) expect(cifras(id), id).toEqual([]);
    for (const [id, a] of [["insulina_insumos", /Pregunta a su equipo de salud/], ["formula_polvo", /pregunta en su control/], ["comida_dialisis", /su centro de diálisis/], ["agua_lactancia", /Pregunta a tu matrona/]] as const) expect(TEXTOS[id]!.d, id).toMatch(a);
    expect(TRAMITES.find((t) => t.id === "cilindro")!.d).toMatch(/su médico/); expect(TRAMITES.find((t) => t.id === "vaso")!.d).toMatch(/pregunta hoy a su médico/); expect(limpio(documento())).toMatch(/pregunta primero a su equipo de salud/i);
});

test("quien se nombra en un texto está citado ahí mismo", () => {
    const firmas: [RegExp, RegExp][] = [[/\bCDC\b/, /^CDC/], [/\bFDA\b/, /^FDA/], [/\bEFSA\b/, /^EFSA/], [/\bMINSAL\b/, /^MINSAL/], [/SENAPRED/, /^SENAPRED/], [/Ready\.gov/, /^Ready\.gov/], [/Suecia/, /Suecia/], [/Alemania/, /Alemania/], [/Japón|japonesa/, /Japón/], [/Reino Unido/, /Reino Unido/], [/británica/, /UKHSA/], [/Sendai/, /^Sendai/], [/Tokushima/, /^Tokushima/], [/huracán Ian/, /huracán Ian/], [/guía (?:federal )?de Estados Unidos/, /^CMS/]];
    const donde: [string, string, string[]][] = [...REGLAS.flatMap((r) => (TEXTOS[r.id] ? [[r.id, `${TEXTOS[r.id]!.n} ${TEXTOS[r.id]!.d ?? ""}`, r.fuentes] as [string, string, string[]]] : [])), ...TRAMITES.map((t) => [t.id, `${t.n} ${t.d}`, t.fuentes] as [string, string, string[]]), ...DIFIEREN.map((x) => [x.t.slice(0, 20), x.t, x.fuentes] as [string, string, string[]])];
    let n = 0; for (const [id, t, fuentes] of donde) for (const [dice, es] of firmas) if (dice.test(t)) { n++; expect(fuentes.map((f) => datos.fuentes[f]![0]).some((x) => es.test(x)), `${id} nombra a ${dice.source}`).toBe(true); } expect(n).toBeGreaterThan(25);
    expect(DIFIEREN[0]!.t, "lo que dice el informe británico es que no se encontraron estudios, no que nadie lo haya medido").not.toMatch(/nadie/i); expect(DIFIEREN.find((x) => x.t.startsWith("Peso"))!.t).toMatch(/Sendai pone un máximo de 15 kilos para hombres y 10 para mujeres; .*Tokushima sugiere/);
});

test("con fórmula en polvo se dice con qué agua se mezcla, sin abrir nada", () => {
    for (const toma of ["hervido", "desechable"] as const) {
        const f = casa({ guaguas: 1, toma }), a = f.find((x) => x.r.id.startsWith("agua_guagua") && deLista(x))!, h = limpio(fila(a, contexto())); expect(segunda(a, {}, false), toma).toContain("Para mezclar, agua envasada"); for (const x of [h, limpio(fila(por(f, "formula_polvo")!, contexto()))]) expect(x).toContain("Para mezclarla, agua envasada; si no hay, hiérvela al menos un minuto.");
        expect(a.r.fuentes).toContain("cdc_polvo"); expect(a.r.fuentes).toContain("minsal_agua"); expect(beber(f, {}), "la de la llave es para beber, no para la fórmula").toContain("Para mezclar la fórmula no uses esta: que sea envasada."); expect(mochila(f, true)).toContain("Agua envasada para mezclar la fórmula");
    }
    expect(TOMAS.find(([id]) => id === "desechable")![1]).toContain("agua envasada"); expect(beber(casa({ guaguas: 1, toma: "pecho" }), {})).not.toContain("fórmula");
});

test("el resumen cuenta los trámites sin hacer, y la comida de la guagua que falta por decir", () => {
    const f = casa({ cond: { concentrador: 1 } }), todo = Object.fromEntries(f.map((x) => [x.r.id, x.casa ?? TODO])); expect(marcha(f, todo, 2)).toBe("Agua para beber: alcanza para 3 días. Marcaste todo lo de la lista. Te faltan 2 trámites."); expect(marcha(f, todo, 1)).toMatch(/Te falta 1 trámite\.$/); expect(marcha(f, {}, 2)).toMatch(/Faltan \d+ cosas y 2 trámites\.$/);
    const g = casa({ personas: 2, guaguas: 1 }), t = Object.fromEntries(g.map((x) => [x.r.id, x.casa ?? TODO])); expect(marcha(g, {}, 0, true)).toMatch(/cosas, sin contar el agua y la comida de la guagua\.$/); expect(marcha(g, t, 0, true)).toContain("Marcaste todo lo de la lista, que no trae el agua ni la comida de la guagua."); expect(SIN_TOMA).toContain(SALUD_LEIDA ? "no dijiste qué toma" : "pregunta en su control");
});

test("«Gratis, hoy» descuenta el agua que ya se marcó", () => {
    const f = casa({ personas: 2 }); expect(beber(f, {})).toContain("Para beber, junta 12 litros."); expect(beber(f, { agua_beber: 6 })).toContain("Para beber, te faltan 6 litros."); for (const h of [12, TODO]) expect(beber(f, { agua_beber: h })).toBe(""); expect(beber(casa({ cond: { dialisis: 1 } }), {})).toBe("");
});

test("lo que se gasta con la gente y los días dice «o más», y lo de varios va en varias mochilas", () => {
    const f = casa({ dias: 14, personas: 15, guaguas: 4, toma: "hervido" }), dice = (id: string) => enLista(por(f, id)!).replace(/\u00a0/g, " "); expect(["papel_higienico", "pilas", "bolsas_basura", "cloro"].map(dice)).toEqual(["1 paquete o más", "2 paquetes o más", "1 rollo o más", "1 botella o más"]);
    // Son justo las que no crecen con la casa y cuya cantidad pusimos nosotros.
    for (const x of f.filter((y) => enLista(y).includes("más"))) { expect(x.r.cuenta, x.r.id).toBe("hogar"); expect(x.r.decision, x.r.id).toBe(true); } expect(dice("agua_beber")).toBe("420 L"); expect(equipaje(1)).toContain("una mochila"); expect(equipaje(3)).toContain("repartido en mochilas");
});

test("los precios llevan fuente y fecha, son de clase A o B, y a los 60 días desaparecen", () => {
    const con = REGLAS.filter((r) => r.precio); expect(con.length).toBeGreaterThan(8); for (const r of con) { expect(["A", "B"]).toContain(r.precio!.clase); expect(r.precio!.min).toBeLessThanOrEqual(r.precio!.max); }
    const p = { clase: "B", min: 1, max: 2, por: "x", fuente: "sernac", fecha: "2026-10-30" } as const; expect(vigente(p, "2026-12-29")).toBe(true); expect(vigente(p, "2026-12-30")).toBe(false);
    const f = por(casa({}), "agua_beber")!; expect(limpio(fila(f, contexto()))).toContain("$1.840 a $2.050 por bidón de 6 L. SERNAC, 22-12-2026"); expect(fila(f, contexto({ hoy: "2027-02-21" }))).not.toContain("$");
    // La linterna se cotizó en agosto: ya no se muestra.
    expect(fila(por(casa({}), "linterna")!, contexto())).not.toContain("$");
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
    expect(lee('{"personas":99,"guaguas":-3,"dias":14,"cond":{"cronicos":40},"oxigeno":{"flujo":900,"horas":12},"tengo":{"agua_beber":6,"radio":-1,"pilas":-4}}')).toEqual({ ...nuevo(), personas: LIMITES.personas[1], dias: 14, cond: { cronicos: 15 }, oxigeno: { horas: 12 }, tengo: { agua_beber: 6, radio: -1 } });
    const e: Estado = { ...nuevo(), personas: 2, cond: { cronicos: 5, auto: 4 } }; expect(cuantas(e, "cronicos")).toBe(2); expect(cuantas(e, "auto")).toBe(1); expect(lee(JSON.stringify(e))).toEqual(e);
    expect(familia({ ...nuevo(), guaguas: 1, toma: "pecho" })).toMatchObject({ persona: 2, guagua: 1, guagua_pecho: 1, lactancia: 1 }); expect(faltaLaToma({ ...nuevo(), guaguas: 1 })).toBe(true); expect(faltaLaToma(nuevo())).toBe(false);
});

test("sin JavaScript se lee la lista para una persona y tres días", () => {
    const h = documento(), t = limpio(h), f = casa({}); for (const x of f.filter(deLista)) expect(t, x.r.id).toContain(TEXTOS[x.r.id]!.n);
    expect(t).toContain("12 litros de agua"); expect(t).toContain("Para una persona y tres días."); expect(h).toContain(`href="${COTIZADOR}"`);
    expect(`${doc.TITULO} | devnico.cl`.length).toBeLessThanOrEqual(62); expect(doc.DESCRIPCION.length).toBeGreaterThan(70); expect(doc.DESCRIPCION.length).toBeLessThanOrEqual(160);
    expect(h, "sin guiones en los atributos: la política del sitio los bloquea").not.toMatch(/\son[a-z]+=/); expect(h.match(/<script(?! nonce="abc")/g)).toBeNull(); 
    // Trae la lista dos veces: por prioridad y por lugar de la casa.
    expect(gzipSync(h).length).toBeLessThan(17_000);
    // El orden acordado.
    const orden = ["¿Quiénes son?", "¿Alguien necesita algo especial?", "¿Qué ya tienen?", "Antes de comprar", "Parte por lo primero", "Primero", "Después", "Si te alcanza", "Gratis, hoy", "Para llevar si hay que salir", "Fuentes y en qué difieren"].map((x) => t.indexOf(x)); expect(orden).not.toContain(-1); expect([...orden].sort((a, b) => a - b)).toEqual(orden);
    for (const a of h.match(/<a [^>]*(?:jumbo|santaisabel|tottus|easy|falabella)[^>]*>/g)!) expect(a).toContain('rel="noreferrer"'); expect(h).not.toMatch(/ahumada|salcobrand/i);
});

test("mientras nadie de urgencias lea la parte de salud, la página no la ofrece y dice a quién no le basta", () => {
    test.skip(SALUD_LEIDA, "ya la leyeron"); const h = documento(), aLaVista = limpio(h.replace(/<label[^>]* id="pregunta" hidden>.*?<\/label>/s, "").replace(/<details[^>]* id="litros" hidden>.*?<\/details>/s, ""));
    expect(aLaVista).toContain(NO_BASTA); expect(aLaVista.replaceAll(NO_BASTA, "")).not.toMatch(/di[aá]li[sz]|insulina|oxígeno|concentrador|cilindro|electrodependiente|mamadera/i);
    for (const k of ["insulina", "dialisis", "concentrador", "cilindro"] as const) expect(h).not.toContain(`id="c${COND.indexOf(k)}"`); expect(h).toContain(`id="c${COND.indexOf("cronicos")}"`);
    // Lo que alguien hubiera guardado con otra versión tampoco la abre.
    expect(lee(JSON.stringify({ ...nuevo(), personas: 2, guaguas: 1, toma: "hervido", cond: { dialisis: 1, cronicos: 1 }, oxigeno: { flujo: 2 } }))).toMatchObject({ toma: "", cond: { cronicos: 1 } });
    const buscar = readFileSync("src/app/buscar.json/route.ts", "utf8"); expect(buscar.slice(buscar.indexOf('"Kit de emergencia"')).split("\n")[0]).not.toMatch(/dialisis|insulina|oxigeno/);
});

test("los identificadores no dicen de qué condición se trata", () => {
    const h = documento() + casa({ personas: 3, guaguas: 1, toma: "hervido", cond: Object.fromEntries(COND.map((k) => [k, 1])) }).filter(deLista).map((x) => fila(x, contexto())).join("") + TRAMITES.map((t, i) => tramite(t, i, contexto())).join("");
    const ids = [...h.matchAll(/ (?:id|for|data-[a-z]+|class)="([^"]+)"/g)].flatMap((m) => m[1]!.split(" ")); expect(ids.length).toBeGreaterThan(200); expect(ids.filter((x) => (COND as string[]).includes(x))).toEqual([]); expect(ids.join(" ")).not.toMatch(/insulina|dialisis|oxigeno|embaraz|cronic|incontin|menstru/);
    const unicos = [...documento().matchAll(/ id="([^"]+)"/g)].map((m) => m[1]); expect(new Set(unicos).size).toBe(unicos.length);
});

test("la página dice quién puede ver lo anotado, y Privacidad, qué se guarda y cómo se borra", () => {
    const h = documento(), privacidad = readFileSync("src/app/privacidad/page.tsx", "utf8"), kit = privacidad.slice(privacidad.indexOf('id: "kit"'), privacidad.indexOf('id: "avisos"')); expect(limpio(h)).toContain("Queda solo en este equipo, y quien lo use puede verlo."); expect(h).toContain('href="/privacidad#kit"');
    expect(kit).toContain('href="/emergencia/kit"'); for (const t of ["datos de salud", "cualquiera que abra la página en el mismo equipo", "Borrar lo que anoté", "20 segundos"]) expect(kit).toContain(t);
});

test("el recordatorio cae en seis meses, en un día que existe, y se deja leer por un calendario", () => {
    for (const [d, sale] of [[new Date(2026, 11, 29), [2027, 5, 28]], [new Date(2026, 7, 31), [2027, 1, 28]], [new Date(2027, 2, 5), [2027, 8, 5]]] as const) { const s = enSeisMeses(d); expect([s.getFullYear(), s.getMonth(), s.getDate()]).toEqual([...sale]); }
    const t = recordatorio(new Date(2026, 11, 29, 10), "https://devnico.cl/emergencia/kit"), l = t.split("\r\n"); expect(t).not.toMatch(/[^\r]\n/); for (const x of l) expect(Buffer.byteLength(x)).toBeLessThanOrEqual(75);
    const junto = t.replace(/\r\n /g, ""); expect(junto).toContain("DTSTART;VALUE=DATE:20270628"); expect(junto).toContain("DTEND;VALUE=DATE:20270629"); expect(junto).toContain("SUMMARY:Cambiar el agua del kit de emergencia"); expect(junto.match(/BEGIN:/g)).toHaveLength(3); expect(junto.match(/END:/g)).toHaveLength(3); expect(l.at(-1)).toBe("");
});

test("los datos publicados son los que salen de las reglas del repositorio", async () => {
    const { arma } = (await import("../../scripts/emergencia/kit.mjs" as string)) as { arma: () => Promise<string> }; expect(await arma(), "correr node scripts/emergencia/kit.mjs").toBe(readFileSync("src/modules/emergencia/kit/datos.json", "utf8"));
    const g = "scripts/emergencia/kit/"; expect((JSON.parse(readFileSync(`${g}reglas.json`, "utf8")) as { version: string }).version).toBe(guardadas.version); for (const x of ["calcula.py", "familias.py"]) expect(readFileSync(g + x, "utf8"), x).not.toMatch(/\/home\/|\.cache/);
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
    runInNewContext(readFileSync("public/sw.js", "utf8"), { self: { location: { origin: "https://devnico.cl" }, skipWaiting: () => undefined, addEventListener: (t: string, f: (e: unknown) => void) => { oyentes[t] = f; } }, URL, Response, Request, Headers, console, setTimeout, clearTimeout, AbortController, AbortSignal, Promise,
        caches: { open: async (n: string) => abre(n), has: async (n: string) => cachés.has(n), keys: async () => [...cachés.keys()], match: async (k: unknown) => { for (const m of cachés.values()) { const r = m.get(clave(k)); if (r) return r.clone(); } return undefined; } },
        fetch: async (q: unknown) => { const r = red(clave(q)); if (!r) throw new TypeError("sin red"); return Object.defineProperty(r, "type", { value: "basic" }); } });
    return { cachés, orden, abre, async instala() { oyentes.install!({ waitUntil: (x: Promise<unknown>) => { espera.push(x); } }); await Promise.all(espera); }, async pide(ruta: string) { let r: Promise<Response> | undefined; oyentes.fetch!({ request: { method: "GET", mode: "navigate", url: `https://devnico.cl${ruta}`, headers: new Headers({ accept: "text/html" }) }, respondWith: (x: Promise<Response>) => { r = x; }, waitUntil: (x: Promise<unknown>) => { espera.push(x); } }); const s = await r!; await Promise.allSettled(espera); return s; } };
}
test("el service worker guarda el programa antes que la página, abre sin internet y no bota lo de la otra página", async () => {
    let edicion = "a1", hay = true; const html = (p: string) => `<title>x</title><script src="/emergencia/${p}.js?v=${edicion}"></script>`;
    const s = sw((r) => (!hay ? undefined : r === "/emergencia" ? new Response(html("cerca")) : r === "/emergencia/kit" ? new Response(html("kit")) : r.startsWith("/emergencia/") ? new Response("programa") : r === "/offline.html" ? new Response("<!-- guardadas -->") : undefined));
    await s.pide("/emergencia"); await s.pide("/emergencia/kit"); expect(s.orden).toEqual(["/emergencia/cerca.js?v=a1", "/emergencia", "/emergencia/kit.js?v=a1", "/emergencia/kit"]);
    edicion = "b2"; await s.pide("/emergencia/kit"); expect([...s.cachés.get("emergencia")!.keys()].sort()).toEqual(["/emergencia", "/emergencia/cerca.js?v=a1", "/emergencia/kit", "/emergencia/kit.js?v=b2"]);
    await s.abre("portfolio-static-v12").put("/offline.html", new Response("<!-- guardadas -->")); hay = false; expect(await (await s.pide("/emergencia/kit")).text()).toContain("kit.js?v=b2"); expect(await (await s.pide("/emergencia/kit.js?v=b2")).text()).toBe("programa");
    const otra = await (await s.pide("/contacto")).text(); expect(otra).toContain('href="/emergencia"'); expect(otra).toContain('href="/emergencia/kit"');
});

test("quien ya tenía /emergencia recibe el kit al instalarse la versión nueva; a quien no la tenía no se le baja nada", async () => {
    const pagina = (p: string) => new Response(`<title>x</title><script src="/emergencia/${p}.js?v=a1"></script>`), red = (r: string) => (r === "/emergencia" ? pagina("cerca") : r === "/emergencia/kit" ? pagina("kit") : r.startsWith("/emergencia/") ? new Response("programa") : undefined);
    const s = sw(red); await s.abre("emergencia").put("/emergencia", pagina("cerca")); s.orden.length = 0; await s.instala(); expect(s.orden).toEqual(["/emergencia/kit.js?v=a1", "/emergencia/kit"]);
    const nadie = sw(red); await nadie.instala(); expect(nadie.orden).toEqual([]); expect(nadie.cachés.has("emergencia")).toBe(false);
    // Sin señal al instalar, se instala igual y se completa en la visita siguiente.
    let hay = false; const mala = sw((r) => (hay ? red(r) : undefined)); await mala.abre("emergencia").put("/emergencia", pagina("cerca")); await mala.instala(); hay = true; await mala.pide("/emergencia"); expect([...mala.cachés.get("emergencia")!.keys()].sort()).toEqual(["/emergencia", "/emergencia/cerca.js?v=a1", "/emergencia/kit", "/emergencia/kit.js?v=a1"]);
});

test("el kit sin copia y sin internet dice qué hay guardado, en vez de fallar", async () => {
    const s = sw(() => undefined); await s.abre("portfolio-static-v12").put("/offline.html", new Response("<h1>Sin conexión</h1><!-- guardadas -->")); await s.abre("emergencia").put("/emergencia", new Response("<title>Emergencia</title>")); const t = await (await s.pide("/emergencia/kit")).text(); expect(t).toContain("Sin conexión"); expect(t).toContain('href="/emergencia"'); expect(t).not.toContain('href="/emergencia/kit"');
});

test("cada cosa de la lista tiene su dibujo y un solo lugar de la casa donde buscarla", () => {
    expect([...ORDEN].sort(), "la lámina trae justo los dibujos que hay").toEqual(Object.keys(COSAS).map((k) => k.slice(2)).sort());
    for (const r of REGLAS) expect(ORDEN, r.id).toContain(dibujoDe(r.id, r.grupo));
    const f = casa({ personas: 3, guaguas: 1, gatos: 1, perros: 1, toma: "pecho", papilla: true, cond: { cronicos: 1, silla_electrica: 1 } }), l = porLugar(f).flatMap(([, , x]) => x.map((y) => y.r.id));
    expect(l.length).toBeGreaterThan(35); expect(new Set(l).size).toBe(l.length); expect([...l].sort()).toEqual(f.filter(deLista).map((x) => x.r.id).sort());
});
