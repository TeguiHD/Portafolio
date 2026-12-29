#!/usr/bin/env node
/**
 * Deja en src/modules/emergencia/kit/datos.json lo que /emergencia/kit usa de las reglas de la investigación: cuánto, para quién y de dónde sale.
 *
 *   node scripts/emergencia/kit.mjs     después: node scripts/emergencia/armar.mjs
 *
 * Para corregir una cantidad: se cambia en kit/reglas.json, se comprueba con kit/calcula.py, se rehacen las familias de la prueba con kit/familias.py
 * y se corre esto. tests/e2e/kit-logica.spec.ts avisa si algo quedó sin rehacer.
 *
 * Los textos que lee la persona no salen de aquí: están en src/modules/emergencia/kit/textos.ts. Quedan afuera los pesos estimados (nadie los ha
 * comprobado en una balanza), los precios que paga el Estado (no son de vitrina) y la fórmula líquida lista, que no se encontró a la venta en Chile.
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const APP = join(dirname(fileURLToPath(import.meta.url)), "../.."), SALIDA = join(APP, "src/modules/emergencia/kit/datos.json"), REGLAS = join(APP, "scripts/emergencia/kit/reglas.json"), FUERA = new Set(["agua_guagua_lista"]);
/** Lo que se cita sin que lo pida una regla: los trámites y «en qué difieren». */
const ADEMAS = ["super_oxigeno", "aspr_oxigeno", "path_oxigeno", "ley21304", "ds65", "nkf", "cdc_dialisis", "res1143", "cdc_vaso", "cdc_polvo", "mcf_vision", "mcf_audicion", "mcf_movilidad", "ready_discapacidad", "senadis", "bbk", "cdc_ian", "peso_tokushima", "peso_sendai", "senapred_incendio"];
/**
 * Fuentes que no decían lo que la página escribe. La de los CDC nombra el embarazo y la enfermedad; la que nombra a quien amamanta es Ready.gov.
 * Con qué agua se mezcla la fórmula lo dicen los CDC, y cuánto se hierve, el MINSAL.
 */
const CORRIGE = { agua_lactancia: ["ready_agua", "efsa_leche"], carpeta_embarazo: ["senapred_manual", "cdc_agua"], agua_guagua_hervido: ["gribble", "oms_taza", "cdc_polvo", "minsal_agua"], agua_guagua_desechable: ["cdc_polvo", "gribble", "minsal_agua"] };
/** A quién más se descuenta. Si en la casa solo puede ser la misma persona la que se dializa y la que amamanta, no se le suma agua para beber (estado.ts la cuenta). */
const RESTA = { agua_lactancia: ["dializa_y_amamanta"] };
/** El nombre con que se cita cada fuente, en español y con su país. */
const NOMBRES = {
    senapred_kit: "SENAPRED, kit de emergencia", senapred_manual: "SENAPRED, Plan Familia Preparada", senapred_genero: "SENAPRED, enfoque de género", senapred_incendio: "SENAPRED, evacuación por incendio", senapred_austral: "SENAPRED, invierno en la zona austral",
    minsal_agua: "MINSAL, agua y alimentos en una emergencia", res1143: "MINSAL, resolución 1.143 de 2023",
    ready_kit: "Ready.gov (EE.UU.), armar un kit", ready_agua: "Ready.gov (EE.UU.), agua", ready_comida: "Ready.gov (EE.UU.), comida", ready_discapacidad: "Ready.gov (EE.UU.), personas con discapacidad",
    ifrc_pape: "IFRC, educación para reducir desastres", ifrc_menstrual: "IFRC, higiene menstrual en emergencias", cms_dialisis: "CMS (EE.UU.), emergencias para quien se dializa",
    mcf_vision: "MCF (Suecia), personas ciegas o que ven poco", mcf_audicion: "MCF (Suecia), personas sordas o que oyen poco", mcf_movilidad: "MCF (Suecia), personas que se mueven con dificultad", mcf_bano: "MCF (Suecia), aseo y baño en una crisis",
    mcf_mascotas: "MCF (Suecia), animales de la casa", mcf_efectivo: "MCF (Suecia), pagos y efectivo en una crisis", mcf_medicina: "MCF (Suecia), remedios para un mes",
    cdc_ian: "CDC (EE.UU.), encuesta después del huracán Ian", cdc_agua: "CDC (EE.UU.), reserva de agua", cdc_polvo: "CDC (EE.UU.), fórmula en polvo en una emergencia", cdc_lista_bebe: "CDC (EE.UU.), lista para familias con guaguas", cdc_vaso: "CDC (EE.UU.), alimentar con vaso",
    cdc_mascotas: "CDC (EE.UU.), kit para mascotas", cdc_insulina: "CDC (EE.UU.), insulina en una emergencia", cdc_diabetes: "CDC (EE.UU.), diabetes en una emergencia", cdc_dialisis: "CDC (EE.UU.), diálisis en una emergencia", fda_insulina: "FDA (EE.UU.), insulina en una emergencia",
    oms_taza: "OMS, preparar la fórmula en taza", gribble: "Gribble y Berry, 2011", efsa_leche: "EFSA (Unión Europea), leche al amamantar", nkf: "National Kidney Foundation (EE.UU.)",
    ble_tabla: "BLE (Alemania), tabla de reserva de comida", bbk: "BBK (Alemania), guía de preparación", maff_guia: "MAFF (Japón), reserva de comida", maff_especial: "MAFF (Japón), reserva para dietas especiales", fare: "FARE (EE.UU.), alergias en un desastre",
    aspr_oxigeno: "ASPR TRACIE (EE.UU.), oxígeno en desastres", path_oxigeno: "PATH, concentradores de oxígeno", super_oxigeno: "Superintendencia de Salud, resolución 17.514", ley21304: "Ley 21.304", ds65: "Decreto 65 de 2021, reglamento de electrodependientes",
    xataka_fm: "Xataka, radio FM en el teléfono", ley21285: "Ley 21.285, radio FM en los teléfonos", senadis: "SENADIS, preparación inclusiva", senadis_tsunami: "SENADIS, tsunami y discapacidad", senadis_2026: "SENADIS y CITRID, discapacidad y riesgo",
    incami_creole: "INCAMI, Plan Familia Preparada en creole", peso_tokushima: "Tokushima (Japón), peso de la mochila", peso_sendai: "Sendai (Japón), peso de la mochila", sernac: "SERNAC", sernac_linterna: "SERNAC", odepa: "ODEPA",
};
/** Fuentes que solo se citan al decir en qué difieren las guías: no están en las reglas. */
const OTRAS = {
    senapred_invierno: ["SENAPRED, invierno", "https://bibliogrd.senapred.gob.cl/handle/1671/8879"],
    mcf_agua: ["MCF (Suecia), agua en una crisis", "https://www.mcf.se/sv/rad-till-privatpersoner/hemberedskap---preppa-for-en-vecka/vatten/tillgang-till-vatten-i-kris/"],
    mcf_basico: ["MCF (Suecia), lo básico en la casa", "https://www.mcf.se/sv/rad-till-privatpersoner/hemberedskap---preppa-for-en-vecka/grunder-i-hemberedskap/"],
    kantei: ["Oficina del Primer Ministro (Japón), reserva en la casa", "https://www.kantei.go.jp/jp/headline/bousai/sonae.html"],
    reino_unido_minimo: ["Agencia sanitaria del Reino Unido (UKHSA), agua mínima", "https://assets.publishing.service.gov.uk/media/6932d5145b5198836f304124/Minimum-water-requirement-rapid-evidence-summary.pdf"],
    reino_unido: ["Gobierno del Reino Unido, prepararse", "https://beready.campaign.gov.uk/be-ready-for-emergencies/"],
};
/** «0.1» → [1, 10]; «6/7» → [6, 7]. En fracciones la cuenta no arrastra decimales y es la misma en cualquier lenguaje. */
const fraccion = (v) => { const [a, b = "1"] = String(v).split("/"), d = (a.split(".")[1] ?? "").length, mcd = (x, y) => (y ? mcd(y, x % y) : x), n = Math.round(Number(a) * 10 ** d), m = Number(b) * 10 ** d, k = mcd(n, m); return [n / k, m / k]; };

/** El texto de datos.json: la prueba lo compara con el que está publicado. */
export async function arma() {
    const r = JSON.parse(await readFile(REGLAS, "utf8")), citadas = new Set(ADEMAS);
    const reglas = r.reglas.filter((x) => !FUERA.has(x.id)).map((x) => {
        if (!x.fuentes?.length) throw new Error(`${x.id} no tiene fuente`);
        const suyas = CORRIGE[x.id] ?? x.fuentes; suyas.forEach((f) => citadas.add(f));
        const precio = x.precio && (x.precio.clase === "A" || x.precio.clase === "B") ? { clase: x.precio.clase, min: x.precio.min, max: x.precio.max, por: x.precio.por, fuente: x.precio.fuente, fecha: r.fuentes[x.precio.fuente].fecha } : undefined;
        if (precio && !/^\d{4}-\d\d-\d\d$/.test(precio.fecha)) throw new Error(`${x.id}: el precio no tiene un día`);
        if (precio) citadas.add(precio.fuente);
        return { id: x.id, grupo: x.grupo, unidad: x.unidad, cuenta: x.cuenta, resta: RESTA[x.id] ?? (x.resta.length ? x.resta : undefined), cantidad: fraccion(x.cantidad), porDia: x.por_dia || undefined, piso: x.dias_piso ?? undefined, parametros: x.parametros.length ? x.parametros : undefined,
            redondeo: fraccion(x.redondeo), envase: x.envase ?? undefined, activa: x.activa_si.length ? x.activa_si : undefined, mochila: x.mochila?.dias ?? x.mochila ?? undefined, prioridad: x.prioridad, precio, decision: x.origen === "decision" || undefined, fuentes: suyas };
    });
    const fuentes = Object.fromEntries([...citadas, ...Object.keys(OTRAS)].sort().map((id) => { if (OTRAS[id]) return [id, OTRAS[id]]; if (!NOMBRES[id] || !r.fuentes[id]) throw new Error(`Falta el nombre o la dirección de la fuente ${id}`); return [id, [NOMBRES[id], r.fuentes[id].url]]; }));
    return `{"version":${JSON.stringify(r.version)},"reglas":[\n${reglas.map((x) => JSON.stringify(x)).join(",\n")}\n],"fuentes":{\n${Object.entries(fuentes).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n")}\n}}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const t = await arma(), d = JSON.parse(t); await writeFile(SALIDA, t); console.log(`${d.reglas.length} reglas y ${Object.keys(d.fuentes).length} fuentes`); }
