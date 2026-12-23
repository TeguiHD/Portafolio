import { expect, test } from "@playwright/test";
import { HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/**
 * Nada pegado ni cortado en el panel (23-12-2026). `space-y-*` se anula si el hijo trae `m-0`, y una rejilla sin
 * `minmax(0, 1fr)` crece con su contenido: los montos quedaban fuera de la pantalla del celular sin poder desplazarse.
 */
test.beforeEach(() => test.skip(!HAY_ADMIN, "necesita el admin de prueba"));
const RUTAS = ["/admin", "/admin/finance", "/admin/finance/accounts", "/admin/finance/transactions", "/admin/finance/reports", "/admin/finance/reminders", "/admin/finance/recurring", "/admin/finance/budgets", "/admin/finance/goals", "/admin/finance/ai", "/admin/gestion-comercial", "/admin/cotizaciones", "/admin/clientes", "/admin/jobs", "/admin/jobs/analysis", "/admin/jobs/search", "/admin/cv-editor", "/admin/jobs/pipeline", "/admin/jobs/empresas", "/admin/jobs/sueldos", "/admin/contact", "/admin/users", "/admin/security", "/admin/profile"];

for (const [nombre, ancho, alto] of [["celular", 360, 780], ["escritorio", 1440, 900]] as const) test(`${nombre}: ningún bloque pegado al de arriba ni texto fuera de la pantalla`, async ({ browser }) => {
    test.setTimeout(150_000);
    const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser), viewport: { width: ancho, height: alto } }), page = await ctx.newPage(), mal: string[] = [];
    for (const ruta of RUTAS) {
        await page.goto(ruta); await page.waitForLoadState("networkidle");
        mal.push(...(await page.evaluate(() => {
            const que = (e: Element) => (e.textContent || e.className).toString().replace(/\s+/g, " ").trim().slice(0, 40), ve = (e: Element) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().height > 1, r: string[] = [];
            const corre = (e: Element) => { for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (/auto|scroll/.test(getComputedStyle(a).overflowX)) return true; return false; };
            for (const e of document.querySelectorAll("main *")) {
                if (!ve(e)) continue;
                if (!e.children.length && !e.closest("svg, [aria-hidden=true], .sr-only") && e.getBoundingClientRect().right > innerWidth + 1 && !corre(e)) r.push(`fuera: «${que(e)}»`);
                if (![...e.classList].some((c) => /^space-y-\d/.test(c))) continue;
                const hijos = [...e.children].filter((h) => ve(h) && !/absolute|fixed/.test(getComputedStyle(h).position) && !h.classList.contains("sr-only"));
                hijos.slice(1).forEach((h, i) => { if (h.getBoundingClientRect().top - hijos[i]!.getBoundingClientRect().bottom < 2) r.push(`pegado: «${que(h)}»`); });
            }
            return r.slice(0, 4);
        })).map((x) => `${ruta} ${x}`));
    }
    expect(mal).toEqual([]); await ctx.close();
});
