import type { Locator, Page } from "@playwright/test";

/** Elige archivos cuando la página ya los atiende: antes de que React la tome, el cambio se pierde (pasa con la latencia de producción). */
export async function elegir(page: Page, archivos: Parameters<Locator["setInputFiles"]>[0]) {
    await page.waitForFunction(() => { const e = document.querySelector('input[type="file"]'); return !!e && Object.keys(e).some((k) => k.startsWith("__react")); });
    await page.locator('input[type="file"]').setInputFiles(archivos);
}
