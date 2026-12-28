import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { DEFAULT_TOOL_REGISTRY } from "../../src/lib/tool-registry";
import { ESTUDIOS_HERRAMIENTAS } from "../../src/lib/como-se-hizo-herramientas";
import { CON_IA, METODO, PRUEBAS_MINIMO } from "../../src/lib/como-se-hizo";
import { problemas } from "./como-se-hizo-textos";

/** «Cómo se hizo»: que cada estudio esté completo, corto, sin relleno y con fuentes. La página la prueba como-se-hizo.spec.ts. */
const CAMPOS = ["para", "reviso", "funciona", "comprueba"] as const;
const textos = () => [
    ...Object.entries(ESTUDIOS_HERRAMIENTAS).flatMap(([slug, e]) => CAMPOS.map((c) => [`${slug}.${c}`, e[c]] as const)),
    ...[CON_IA.resumen, ...CON_IA.filas.map((f) => f.texto)].map((t, i) => [`conIa.${i}`, t] as const),
    ...METODO.flatMap((m) => [[`metodo.${m.paso}`, `${m.texto} ${m.ejemplo}`] as const]),
];

test.describe("«Cómo se hizo»: los datos", () => {
    test("cada herramienta del catálogo tiene su estudio, con las cuatro filas escritas", () => {
        const sin = DEFAULT_TOOL_REGISTRY.filter((t) => !ESTUDIOS_HERRAMIENTAS[t.slug]).map((t) => t.slug);
        expect(sin, "herramientas sin «Cómo se hizo»").toEqual([]);
        for (const [slug, e] of Object.entries(ESTUDIOS_HERRAMIENTAS)) {
            expect(DEFAULT_TOOL_REGISTRY.some((t) => t.slug === slug), `${slug} no está en el catálogo`).toBe(true);
            for (const c of CAMPOS) expect(e[c].trim().length, `${slug}.${c}`).toBeGreaterThan(20);
        }
    });

    test("sin relleno, sin «→», sin emojis y sin mayúsculas sostenidas que no sean siglas", () => {
        expect(textos().flatMap(([donde, t]) => problemas(donde, t))).toEqual([]);
    });

    test("corto: ninguna fila pasa de 60 palabras", () => {
        const largas = textos().filter(([, t]) => t.split(/\s+/).length > 60).map(([d, t]) => `${d} (${t.split(/\s+/).length})`);
        expect(largas).toEqual([]);
    });

    test("las fuentes son direcciones https, sin repetir en una misma ficha", () => {
        for (const [donde, fuentes] of Object.entries(ESTUDIOS_HERRAMIENTAS).map(([slug, e]) => [slug, e.fuentes] as const)) {
            for (const f of fuentes) {
                expect(new URL(f.url).protocol, `${donde}: ${f.url}`).toBe("https:");
                expect(f.nombre.trim().length, `${donde}: nombre de ${f.url}`).toBeGreaterThan(3);
            }
            expect(new Set(fuentes.map((f) => f.url)).size, donde).toBe(fuentes.length);
        }
    });

    test(`«más de ${PRUEBAS_MINIMO} pruebas» sigue siendo cierto`, () => {
        // Cada test( escrito cuenta una vez, aunque corra en un ciclo: el número real es mayor.
        const dir = join(process.cwd(), "tests", "e2e");
        const total = readdirSync(dir).filter((f) => f.endsWith(".spec.ts"))
            .reduce((n, f) => n + [...readFileSync(join(dir, f), "utf8").matchAll(/^\s*test\(/gm)].length, 0);
        expect(total).toBeGreaterThan(PRUEBAS_MINIMO);
    });
});
