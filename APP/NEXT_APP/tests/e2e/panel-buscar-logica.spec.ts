import { expect, test } from "@playwright/test";
import { leerConsulta } from "../../src/modules/admin/buscar/consulta";
import { resaltar, trozoCon } from "../../src/modules/admin/buscar/resaltar";

const HOY = "2026-12-25"; // viernes
const lee = (t: string) => { const { palabras, tipos, etiquetas, desde, hasta, min, max } = leerConsulta(t, HOY); return { palabras, tipos, etiquetas, desde, hasta, min, max }; };
const nada = { palabras: [], tipos: [], etiquetas: [], desde: undefined, hasta: undefined, min: undefined, max: undefined };

test("lo escrito sin más queda en palabras, sin tildes ni conectores", () => {
    expect(lee("Contrato con la Municipalidad de Ñuñoa")).toEqual({ ...nada, tipos: ["contrato"], palabras: ["municipalidad", "nunoa"] });
    expect(lee("rut 76.543.210-3")).toEqual({ ...nada, palabras: ["rut", "76.543.210-3"] });
    expect(lee("de")).toEqual({ ...nada, palabras: ["de"] });
    expect(lee("   ")).toEqual(nada);
});

test("los tipos filtran al principio o en plural, y entre comillas se busca tal cual", () => {
    expect(lee("pagos naceti")).toEqual({ ...nada, tipos: ["pago"], palabras: ["naceti"] });
    expect(lee("naceti cotizaciones")).toEqual({ ...nada, tipos: ["propuesta"], palabras: ["naceti"] });
    // En singular y en medio es parte de lo que se busca.
    expect(lee("comprobante pago hosting")).toEqual({ ...nada, palabras: ["comprobante", "pago", "hosting"] });
    expect(lee('"pagos de noviembre"')).toEqual({ ...nada, palabras: ["pagos de noviembre"] });
    expect(lee("notas y mensajes de carola")).toEqual({ ...nada, tipos: ["apunte", "mensaje"], palabras: ["carola"] });
});

test("entiende las fechas como se dicen", () => {
    const f = (t: string) => { const c = lee(t); return [c.desde, c.hasta, c.palabras.join(" ")]; };
    expect(f("pagos de noviembre")).toEqual(["2026-11-01", "2026-11-30", ""]);
    expect(f("gastos de enero 2025")).toEqual(["2025-01-01", "2025-01-31", ""]);
    // Diciembre es este; un mes que aún no llega es el del año pasado.
    expect(f("hosting diciembre")).toEqual(["2026-12-01", "2026-12-31", "hosting"]);
    expect(leerConsulta("febrero", "2026-01-10").desde).toBe("2025-02-01");
    expect(leerConsulta("febrero", "2024-03-10").hasta).toBe("2024-02-29");
    expect(f("mensajes de la semana pasada")).toEqual(["2026-12-14", "2026-12-20", ""]);
    expect(f("esta semana")).toEqual(["2026-12-21", "2026-12-25", ""]);
    expect(f("hoy")).toEqual(["2026-12-25", "2026-12-25", ""]);
    expect(f("ayer")).toEqual(["2026-12-24", "2026-12-24", ""]);
    expect(f("el mes pasado")).toEqual(["2026-11-01", "2026-11-30", ""]);
    expect(f("últimos 10 días")).toEqual(["2026-12-16", "2026-12-25", ""]);
    expect(f("15 de noviembre")).toEqual(["2026-11-15", "2026-11-15", ""]);
    expect(f("15/11/2026 dominio")).toEqual(["2026-11-15", "2026-11-15", "dominio"]);
    expect(f("contratos 2025")).toEqual(["2025-01-01", "2025-12-31", ""]);
    // Una fecha que no existe es texto, no un filtro.
    expect(f("31/02/2026")).toEqual([undefined, undefined, "31/02/2026"]);
});

test("entiende los montos como se dicen", () => {
    const m = (t: string) => { const c = lee(t); return [c.min, c.max, c.palabras.join(" ")]; };
    expect(m("más de 100 mil")).toEqual([100_000, undefined, ""]);
    expect(m("pagos sobre $1.500.000")).toEqual([1_500_000, undefined, ""]);
    expect(m("gastos menos de 1,5 millones")).toEqual([undefined, 1_500_000, ""]);
    expect(m("entre 50 mil y 80 mil hosting")).toEqual([50_000, 80_000, "hosting"]);
    expect(m("entre 50 y 80 mil")).toEqual([50_000, 80_000, ""]);
    expect(m("$39.750")).toEqual([39_750, 39_750, ""]);
    // Un número suelto puede ser un folio: se busca, no filtra.
    expect(m("2026-048")).toEqual([undefined, undefined, "2026-048"]);
});

test("las etiquetas van aparte, y se cuenta lo que se entendió", () => {
    expect(lee("#Trabajo apuntes hosting")).toEqual({ ...nada, etiquetas: ["trabajo"], tipos: ["apunte"], palabras: ["hosting"] });
    expect(leerConsulta("pagos de noviembre sobre 100 mil", HOY).dicho).toEqual(["Pagos", "noviembre de 2026", "$100.000 o más"]);
    expect(leerConsulta("mensajes de ayer", HOY).dicho).toEqual(["Mensajes", "24 de diciembre"]);
});

test("un texto larguísimo no se cuelga ni pasa entero", () => {
    const antes = Date.now(), c = leerConsulta("a1 ".repeat(5000) + "entre ".repeat(2000), HOY);
    expect(Date.now() - antes).toBeLessThan(200);
    expect(c.palabras.length).toBeLessThanOrEqual(8);
});

test("resalta sin mover el texto y junta lo que se pisa", () => {
    expect(resaltar("Cotización Ñuñoa", ["cion", "nunoa"])).toEqual([{ v: "Cotiza", si: false }, { v: "ción", si: true }, { v: " ", si: false }, { v: "Ñuñoa", si: true }]);
    expect(resaltar("aaa", ["aa", "a"])).toEqual([{ v: "aaa", si: true }]);
    expect(resaltar("nada", [])).toEqual([{ v: "nada", si: false }]);
    expect(resaltar("<b>x</b>", ["<b>"])[0]).toEqual({ v: "<b>", si: true });
});

test("el trozo corta entre palabras y deja adentro lo buscado", () => {
    const largo = `${"palabra ".repeat(20)}mantención mensual del sitio ${"otra ".repeat(30)}`, t = trozoCon(largo, "mantencion");
    expect(t).toContain("mantención"); expect(t.length).toBeLessThan(170); expect(t).toMatch(/^…palabra .* (otra|mensual|sitio)…$/);
    expect(trozoCon("corto y directo", "directo")).toBe("corto y directo");
});
