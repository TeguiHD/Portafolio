import { expect, test } from "@playwright/test";
import { TOOL_SEO_SLUGS } from "../../src/lib/seo/tools-content";

/**
 * «N herramientas» en las descripciones y textos públicos debe ser la cuenta real del registro. El 29-11-2026 la
 * descripción del layout raíz (la de toda página sin descripción propia, y la que muestran Google y las redes) seguía
 * diciendo 29 cuando ya eran 33.
 */
const TOTAL = TOOL_SEO_SLUGS.length;

test.describe("la cuenta de herramientas", () => {
    for (const ruta of ["/", "/herramientas", "/servicios/herramientas-web", "/llms.txt"]) {
        test(`${ruta}: toda mención «N herramientas» dice ${TOTAL}`, async ({ request }) => {
            const html = await (await request.get(ruta)).text();
            const menciones = [...html.matchAll(/\b(\d+) herramientas\b/g)].map((m) => Number(m[1]));
            expect(menciones.length, `${ruta} no menciona la cuenta`).toBeGreaterThan(0);
            expect(menciones.filter((n) => n !== TOTAL), `${ruta} tiene cuentas desactualizadas`).toEqual([]);
        });
    }
});
