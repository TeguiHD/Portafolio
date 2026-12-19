import { expect, test } from "@playwright/test";
import { PORTADA } from "./viva-utils";
import { TOOL_COUNT } from "../../src/lib/tool-count";
import { getDefaultPublicToolCatalog } from "../../src/lib/tool-registry";
import { DESTACADAS_RESPALDO } from "../../src/lib/tool-destacadas";

const catalogo = getDefaultPublicToolCatalog();
/** Las 12 que giran sin filtro: las destacadas y luego el orden del catálogo (Herramientas.tsx, visiblesDe). */
const primero = DESTACADAS_RESPALDO.map((s) => catalogo.findIndex((x) => x.slug === s)).filter((i) => i >= 0);
const enOrbita = [...primero, ...catalogo.map((_, i) => i).filter((i) => !primero.includes(i))].slice(0, 12);

test.describe("Materia viva: herramientas", () => {
    test("están todas las herramientas reales, con su nombre", async ({ page }) => {
        await page.goto(PORTADA);
        const nodos = page.locator(".he-nodo");
        await expect(nodos).toHaveCount(TOOL_COUNT);
        const nombres = await nodos.evaluateAll((ns) => ns.map((n) => n.getAttribute("aria-label")));
        expect([...nombres].sort()).toEqual(catalogo.map((t) => t.name).sort());
    });

    test("al enfocar una, se nombra y se puede abrir", async ({ page }) => {
        await page.goto(PORTADA);
        await expect(page.locator("canvas#materia")).toHaveAttribute("data-forma-activa", "figuras");
        const t = catalogo[3];
        await page.locator(`.he-nodo[aria-label="${t.name}"]`).focus();
        await expect(page.locator("#he-nombre")).toHaveText(t.name);
        await expect(page.locator("#he-abrir")).toHaveAttribute("href", `/herramientas/${t.slug}`);
    });

    test("lo elegido se sostiene al ir a «Abrir» con el teclado", async ({ page }) => {
        await page.goto(PORTADA);
        await expect(page.locator("canvas#materia")).toHaveAttribute("data-forma-activa", "figuras");
        const t = catalogo[3];
        await page.locator(`.he-nodo[aria-label="${t.name}"]`).focus();
        await page.keyboard.press("Tab"); // un solo alto de tabulación: de la elegida se pasa directo a «Abrir»
        await expect(page.locator("#he-abrir")).toBeFocused();
        await page.waitForTimeout(3500); // antes, a los 3,2 s la órbita elegía otra por su cuenta
        await expect(page.locator("#he-abrir")).toHaveAttribute("href", `/herramientas/${t.slug}`);
        // Con las flechas se recorre la órbita: la siguiente de las que giran.
        await page.locator(`.he-nodo[aria-label="${t.name}"]`).focus();
        await page.keyboard.press("ArrowRight");
        const siguiente = enOrbita[(enOrbita.indexOf(3) + 1) % enOrbita.length]!;
        await expect(page.locator("#he-nombre")).toHaveText(catalogo[siguiente].name);
    });

    test("cada herramienta que gira tiene su lugar en la órbita, aunque el catálogo crezca", async ({ page }) => {
        await page.goto(PORTADA);
        await page.locator("#herramientas").scrollIntoViewIfNeeded();
        await page.waitForTimeout(600);
        // Giran 12; las demás esperan ocultas (.he-fuera) hasta que se filtra su categoría.
        const sinLugar = await page.locator(".he-nodo:not(.he-fuera)").evaluateAll((ns) => ns.filter((n) => !(n as HTMLElement).style.transform).map((n) => n.getAttribute("aria-label")));
        expect(sinLugar).toEqual([]);
        await expect(page.locator(".he-nodo:not(.he-fuera)")).toHaveCount(enOrbita.length);
        // Con cada filtro, todas las de la categoría tienen lugar (aunque sean más de 12 o la categoría crezca).
        const botones = page.locator("#he-grupos button");
        for (let k = 0; k < await botones.count(); k++) {
            await botones.nth(k).click();
            await expect(botones.nth(k)).toHaveAttribute("aria-pressed", "true");
            await page.waitForTimeout(100);
            const sinLugarAqui = await page.locator(".he-nodo:not(.he-fuera)").evaluateAll((ns) => ns.filter((n) => !(n as HTMLElement).style.transform).map((n) => n.getAttribute("aria-label")));
            expect(sinLugarAqui).toEqual([]);
            await botones.nth(k).click();
        }
    });

    test("filtrar por categoría deja solo las suyas", async ({ page }) => {
        await page.goto(PORTADA);
        await expect(page.locator("canvas#materia")).toHaveAttribute("data-forma-activa", "figuras");
        await page.locator("#herramientas").scrollIntoViewIfNeeded();
        await page.getByRole("button", { name: /^Seguridad/ }).click();
        const esperadas = catalogo.filter((x) => x.category === "seguridad").length;
        await expect(page.locator(".he-nodo:not(.he-fuera)")).toHaveCount(esperadas);
    });

    test("ningún ícono lleva sombra: se agrandan y achican todo el tiempo", async ({ page }) => {
        await page.goto(PORTADA);
        const sombras = await page.locator(".he-nodo").evaluateAll((ns) => ns.map((n) => getComputedStyle(n).boxShadow));
        expect(sombras.length).toBe(TOOL_COUNT);
        expect(sombras.every((s) => s === "none")).toBe(true);
    });
});
