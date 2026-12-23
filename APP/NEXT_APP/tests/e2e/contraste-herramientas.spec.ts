import { expect, test, type Page } from "@playwright/test";

/** Con una imagen cargada, todo lo escrito en las herramientas de imagen se lee: 4,5 a 1 contra su fondo (3 a 1 si es grande), en claro y en oscuro. */
const HERRAMIENTAS = ["convertir-imagen", "comprimir-imagen", "redimensionar", "recortar-imagen", "marca-agua", "paleta-colores", "favicon", "convertir-ico", "quitar-fondo", "censurar-imagen", "metadatos", "esteganografia-imagen", "ascii"];

/** Los textos que no llegan al mínimo. Los colores se pasan a sRGB pintándolos, que también entiende oklch y color-mix. */
const ilegibles = (page: Page) => page.evaluate(() => {
    const g = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!, malos = new Set<string>();
    const color = (s: string) => { g.clearRect(0, 0, 1, 1); g.fillStyle = s; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0]!, d[1]!, d[2]!, d[3]! / 255]; };
    const sobre = (a: number[], f: number[]) => [0, 1, 2].map((i) => a[i]! * a[3]! + f[i]! * (1 - a[3]!));
    const luz = (c: number[]) => { const [r, v, a] = c.map((x) => (x / 255 <= .03928 ? x / 255 / 12.92 : ((x / 255 + .055) / 1.055) ** 2.4)); return .2126 * r! + .7152 * v! + .0722 * a!; };
    for (const e of document.querySelectorAll<HTMLElement>("main *")) {
        // Lo escrito en un campo no es texto de la página: se mira por su valor.
        const campo = e.matches("select, textarea, input:not([type=range], [type=checkbox], [type=radio], [type=color], [type=file])");
        if (!campo && ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
        const s = getComputedStyle(e), r = e.getBoundingClientRect(); if (r.width < 3 || s.visibility === "hidden") continue;
        // El nombre de cada paso cuelga fuera de su círculo: su fondo no es el de su caja.
        if (e.closest("[disabled], [aria-hidden=true], [inert], .sr-only, svg, .mesa-nodo small")) continue;
        let opaco = 1; const capas: number[][] = [];
        for (let x: HTMLElement | null = e; x; x = x.parentElement) { const c = getComputedStyle(x), f = color(c.backgroundColor); opaco *= Number(c.opacity); if (f[3]) { capas.push(f); if (f[3] === 1) break; } }
        if (opaco < .1) continue; const fondo = capas.reverse().reduce((f, c) => sobre(c, f), [255, 255, 255]), t = color(s.color); t[3]! *= opaco;
        const [a, b] = [luz(sobre(t, fondo)), luz(fondo)].sort((p, q) => q - p), k = (a! + .05) / (b! + .05), px = parseFloat(s.fontSize);
        if (k < (px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5)) malos.add(`${k.toFixed(2)} «${(campo ? e.id || "campo" : e.textContent!.trim()).slice(0, 30)}» ${e.tagName.toLowerCase()}.${String(e.className).slice(0, 50)}`);
    }
    return [...malos];
});

for (const tema of ["claro", "oscuro"]) for (const slug of HERRAMIENTAS) {
    test(`${slug}, en ${tema}: todo se lee`, async ({ page, context }) => {
        await context.route("https://staticimgly.com/**", (r) => r.abort("failed")); await page.emulateMedia({ reducedMotion: "reduce" });
        await page.addInitScript((t) => localStorage.setItem("tema", t), tema); await page.goto(`/herramientas/${slug}`); await expect(page.locator("html")).toHaveAttribute("data-tema", tema);
        // La página ya se ve antes de responder: si el primer intento llega muy temprano, se repite.
        await expect(async () => {
            const ejemplo = page.getByRole("button", { name: "Probar con un ejemplo" }).first();
            if (await ejemplo.isVisible()) await ejemplo.click(); else await page.locator('input[type="file"]').first().setInputFiles("public/ejemplos/reparto.jpg");
            await expect(page.locator("main")).toContainText(/reparto|mirador|logo|credencial/, { timeout: 5000 });
        }).toPass({ timeout: 25_000 }); await page.waitForTimeout(900);
        expect(await ilegibles(page)).toEqual([]);
    });
}
