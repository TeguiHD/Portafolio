import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";
import sharp from "sharp";

/**
 * La barra de progreso de los casos de IA sin valor (mientras baja el modelo). Con `appearance: none`, Chromium pinta
 * el tramo indeterminado solo a través de su animación; el Chromium que trae Playwright es anterior a ese cambio, así
 * que esta prueba corre en el Chrome instalado (el que usan los visitantes).
 */
const CHROME = "/usr/bin/google-chrome";
test.use({ serviceWorkers: "block", channel: "chrome" });
test.skip(!existsSync(CHROME), `necesita Chrome en ${CHROME}`);

test.describe("diseño", () => {
    test("la barra de progreso sin valor (indeterminada) muestra un tramo que avanza", async ({ page }) => {
        await page.goto("/ia/relieve");
        await page.waitForLoadState("networkidle");
        // En una caja propia, fuera de lo que React hidrata (si no, la quita al hidratar).
        const barra = await page.evaluateHandle(() => {
            const caja = Object.assign(document.createElement("div"), { className: "ia-caso" });
            const p = document.createElement("progress");
            p.setAttribute("aria-label", "prueba");
            caja.append(p);
            document.body.append(caja);
            return p;
        });
        const tramo = async () => {
            const png = await barra.asElement()!.screenshot();
            const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
            // Columnas con el color de acento (verde azulado): dónde está el tramo.
            const cols: number[] = [];
            for (let x = 0; x < info.width; x++) {
                const i = (Math.floor(info.height / 2) * info.width + x) * info.channels;
                if (data[i + 1] > 150 && data[i + 1] > data[i] + 40) cols.push(x);
            }
            return cols;
        };
        const antes = await tramo();
        await page.waitForTimeout(400);
        const despues = await tramo();
        expect(antes.length).toBeGreaterThan(5);
        expect(despues.length).toBeGreaterThan(5);
        expect(despues[0]).not.toBe(antes[0]);
    });
});
