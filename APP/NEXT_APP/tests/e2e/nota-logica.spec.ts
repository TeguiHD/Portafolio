import { expect, test } from "@playwright/test";
import { apoyado, claveNota, parrafosDe, puntosBuenos, relacionadas } from "@/modules/pulse/lib/nota-texto";
import type { PulseNewsItem } from "@/modules/pulse/types";

/** Lo que la ficha del blog agrega a una nota: leer la página, comprobar los puntos y encontrar otras sobre lo mismo. */
const L = (t: string) => `${t} y sigue con bastante más texto para que cuente como un párrafo de verdad en la página.`;
const nota = (id: string, title: string, extra: Partial<PulseNewsItem> = {}): PulseNewsItem => ({ id, title, url: `https://example.com/${id}`, source: "Medio", category: "security", publishedAt: "2026-12-20T00:00:00Z", timestampLabel: "", ...extra });

test.describe("la ficha: leer el artículo", () => {
    test("saca los párrafos y deja fuera menús, scripts y pies", () => {
        const html = `<html><nav><p>${L("Menú")}</p></nav><script>var a="<p>${L("Guion")}</p>"</script><p>${L("Aviso de cookies")}</p><article><h1>Título</h1><p class="x">${L("Uno &amp; <b>dos</b>&#8217;s")}</p><p>corto</p><p>${L("Tres")}<p>${L("Cuatro &ntilde;")}</article><footer><p>${L("Pie")}</p></footer>`;
        const p = parrafosDe(html);
        expect(p.map((x) => x.split(" y sigue")[0])).toEqual(["Uno & dos’s", "Tres", "Cuatro ñ"]);
    });
    test("sin <article> toma los párrafos de la página", () => {
        expect(parrafosDe(`<div><p>${L("Solo")}</p></div>`)).toHaveLength(1);
        expect(parrafosDe("")).toEqual([]);
        expect(parrafosDe("texto sin etiquetas")).toEqual([]);
    });
    test("una página preparada para colgarlo no lo cuelga", () => {
        const malas = ["<a".repeat(250_000), "<script></script>".repeat(30_000), "<p>".repeat(160_000), "&#".repeat(250_000), `<p>${"<".repeat(400_000)}`, "<script>".repeat(60_000)];
        for (const m of malas) { const t = performance.now(); parrafosDe(m); expect(performance.now() - t, m.slice(0, 12)).toBeLessThan(700); }
    });
});

test.describe("la ficha: los puntos de la IA", () => {
    const texto = "OpenAI presentó GPT-7 el martes. Cuesta 20 dólares y afecta a 1,500 empresas de Estados Unidos.";
    test("acepta lo que está en el artículo y rechaza lo inventado", () => {
        expect(apoyado("La empresa OpenAI presentó GPT-7 y cuesta 20 dólares.", texto)).toBe(true);
        expect(apoyado("Afecta a 1.500 empresas estadounidenses, según OpenAI.", texto)).toBe(true);
        expect(apoyado("El modelo cuesta 25 dólares.", texto)).toBe(false);
        expect(apoyado("El modelo compite con Gemini de Google.", texto)).toBe(false);
        expect(apoyado("Mira https://malo.example para más.", texto)).toBe(false);
        expect(apoyado("Un <b>punto</b> con etiquetas.", texto)).toBe(false);
    });
    test("quita viñetas y repetidos; con menos de dos no muestra ninguno", () => {
        const a = "OpenAI presentó GPT-7 el martes pasado.", b = "El precio anunciado es de 20 dólares.";
        expect(puntosBuenos([`- ${a}`, a, b, 7, "corto"], texto)).toEqual([a, b]);
        expect(puntosBuenos([a, "Costará 999 dólares desde enero próximo."], texto)).toEqual([]);
        expect(puntosBuenos("no es lista", texto)).toEqual([]);
        expect(puntosBuenos(undefined, texto)).toEqual([]);
    });
});

test.describe("la ficha: otras notas sobre lo mismo", () => {
    const resto = Array.from({ length: 20 }, (_, i) => nota(`r${i}`, `Asunto distinto número ${"abcdefghijklmnopqrst"[i]}${"qwertyuiopasdfghjklz"[i]}xyz`, { category: "dev" }));
    test("encuentra las que comparten lo poco común y no la propia", () => {
        const a = nota("a", "Fortinet corrige una falla crítica en FortiWeb"), b = nota("b", "FortiWeb: atacantes ya usan la falla de Fortinet"), c = nota("c", "Moodle estrena su versión nueva");
        expect(relacionadas(a, [a, b, c, ...resto]).map((n) => n.id)).toEqual(["b"]);
        expect(relacionadas(c, [a, b, c, ...resto])).toEqual([]);
    });
    test("cruza idiomas con la traducción", () => {
        const a = nota("a", "Casio data breach at Yotpo provider", { tituloEs: "Filtración de Casio en su proveedor Yotpo" }), b = nota("b", "Yotpo confirma la filtración que tocó a Casio");
        expect(relacionadas(b, [a, b, ...resto]).map((n) => n.id)).toEqual(["a"]);
    });
    test("la clave es estable, corta y distinta entre notas", () => {
        expect(claveNota("x")).toMatch(/^[\da-f]{16}$/);
        expect(claveNota("x")).toBe(claveNota("x"));
        expect(new Set(resto.map((n) => claveNota(n.id))).size).toBe(resto.length);
    });
});
