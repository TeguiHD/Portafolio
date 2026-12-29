import { expect, test } from "@playwright/test";

/** Dos líneas a pocos píxeles, sin nada escrito entre ellas, se ven como un descuido. Pasaba al terminar una lista de filas y empezar otro bloque. */
const RUTAS = ["boleta-honorarios", "dividir-gastos", "dias-habiles", "finiquito", "horas-extra", "impuestos", "notas", "reajuste-ipc", "rut", "uf-utm", "subredes", "sueldo-liquido", "jwt", "regex"];

test.use({ viewport: { width: 390, height: 844 } });

for (const slug of RUTAS) {
    test(`${slug}: ninguna línea queda pegada a otra`, async ({ page }) => {
        await page.goto(`/herramientas/${slug}`);
        await expect(page.locator(".md").first()).toBeVisible();
        const juntas = () => page.evaluate(() => {
            const lineas: { y: number; de: string }[] = [], pinta = (c: string) => c !== "transparent" && !/, 0\)$/.test(c);
            for (const e of document.querySelectorAll("main *")) {
                const s = getComputedStyle(e), b = e.getBoundingClientRect();
                // Una caja con borde a los lados es un campo o un botón, no una línea.
                if (b.width < 250 || !b.height || !e.checkVisibility({ visibilityProperty: true }) || parseFloat(s.borderLeftWidth)) continue;
                const de = `${e.tagName.toLowerCase()}.${e.getAttribute("class") ?? ""}`;
                if (parseFloat(s.borderTopWidth) && pinta(s.borderTopColor)) lineas.push({ y: b.top + scrollY, de: `arriba de ${de}` });
                if (parseFloat(s.borderBottomWidth) && pinta(s.borderBottomColor)) lineas.push({ y: b.bottom + scrollY, de: `abajo de ${de}` });
            }
            lineas.sort((a, b) => a.y - b.y);
            return lineas.flatMap((l, i) => { const d = i ? l.y - lineas[i - 1]!.y : 99; return d < 30 ? [`${Math.round(d)} px: ${lineas[i - 1]!.de} y ${l.de}`] : []; });
        });
        await expect.poll(juntas).toEqual([]);
    });
}

test("debajo de una herramienta, el enlace y «Compartir» son del mismo tamaño y se tocan bien", async ({ page }) => {
    await page.goto("/herramientas/qr");
    const pie = page.locator(".tool-estudio-pie"), enlace = pie.getByRole("link"), boton = pie.getByRole("button", { name: "Compartir" });
    const letra = (e: Element) => getComputedStyle(e).fontSize;
    expect(await boton.evaluate(letra)).toBe(await enlace.evaluate(letra));
    for (const b of [await enlace.boundingBox(), await boton.boundingBox()]) expect(b!.height).toBeGreaterThanOrEqual(44);
});

test.describe("en el computador", () => {
    test.use({ viewport: { width: 1100, height: 900 } });
    for (const slug of ["sueldo-liquido", "horas-extra", "reajuste-ipc", "finiquito", "credito-hipotecario"]) {
        test(`${slug}: los campos de a dos calzan`, async ({ page }) => {
            await page.goto(`/herramientas/${slug}`);
            const corridos = () => page.locator(".md-pareja").evaluateAll((parejas) => parejas.flatMap((p) => {
                const campos = [...p.children].map((c) => {
                    const caja = c.querySelector(".md-selector, .cl-entrada")?.getBoundingClientRect();
                    return { nombre: (c.textContent ?? "").slice(0, 20), izq: c.getBoundingClientRect().left, arriba: caja?.top ?? 0, alto: caja?.height ?? 0 };
                }).filter((c) => c.alto);
                const [a, b] = campos;
                return a && b && a.izq !== b.izq && (Math.abs(a.arriba - b.arriba) > 1 || Math.abs(a.alto - b.alto) > 1) ? [`${a.nombre} ${a.arriba}+${a.alto} y ${b.nombre} ${b.arriba}+${b.alto}`] : [];
            }));
            await expect(page.locator(".md-pareja").first()).toBeVisible();
            expect(await corridos()).toEqual([]);
        });
    }
});
