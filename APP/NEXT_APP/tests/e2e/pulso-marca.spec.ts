import { expect, test } from "@playwright/test";

test("un texto ajeno no sale dibujado con la marca del sitio, y el blog no pide ese dibujo", async ({ page, request }) => {
    const r = await request.get("/api/pulse/placeholder?title=Aviso%20inventado&source=Otro");
    expect(r.status()).toBe(404);
    expect(await r.text()).not.toContain("Aviso inventado</text>");
    const pedidas: string[] = [];
    page.on("request", (p) => { if (p.url().includes("/api/pulse/placeholder")) pedidas.push(p.url()); });
    await page.goto("/blog");
    // La foto va en la ficha de cada nota, y las notas sin foto llevan esa dirección como marca.
    const titulares = page.locator("#indice .bp-fila button"), ficha = page.locator("dialog.bp-ficha"), cuantos = Math.min(await titulares.count(), 8);
    for (let i = 0; i < cuantos; i++) {
        await titulares.nth(i).click();
        await expect(ficha).toHaveAttribute("open", "");
        await page.keyboard.press("Escape");
        await expect(ficha).not.toHaveAttribute("open", "");
    }
    expect(pedidas).toEqual([]);
});
