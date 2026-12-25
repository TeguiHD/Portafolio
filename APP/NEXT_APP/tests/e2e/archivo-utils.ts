import type { Locator, Page } from "@playwright/test";

/** Espera a que React tome la página: un clic o un archivo de antes se pierde (pasa con la latencia de producción, donde la prueba es más rápida que una persona). */
export const tomada = (page: Page) => page.waitForFunction(() => { const e = document.querySelector('input[type="file"]'); return !!e && Object.keys(e).some((k) => k.startsWith("__react")); });
/** Abre un caso y espera a que atienda. */
export async function abrir(page: Page, ruta: string) { await page.goto(ruta); await tomada(page); }

/** Elige archivos cuando la página ya los atiende. */
export async function elegir(page: Page, archivos: Parameters<Locator["setInputFiles"]>[0]) {
    await tomada(page);
    await page.locator('input[type="file"]').setInputFiles(archivos);
}
