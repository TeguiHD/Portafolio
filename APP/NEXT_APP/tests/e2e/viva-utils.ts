import type { Page } from "@playwright/test";

export const PORTADA = "/";

/** Espera a que React haya tomado la página: antes, un clic no llega a nadie. */
export const hidratada = (page: Page) => page.waitForFunction(() => { const n = document.getElementById("nb"); return !!n && Object.keys(n).some((k) => k.startsWith("__reactFiber")); });
