import { expect, test } from "@playwright/test";

test.use({ locale: "es-CL", viewport: { width: 390, height: 844 } });

test("se elige el idioma, se toca la frase y se ve en grande; se cierra de tres maneras", async ({ page }) => {
    await page.goto("/manual/frases"); await page.getByText("Francés").click();
    const frase = page.getByRole("button", { name: /Llama a una ambulancia/ }); await frase.click();
    const grande = page.locator("#grande"); await expect(grande).toBeVisible(); await expect(page.locator("#dicha")).toHaveText("Appelez une ambulance."); await expect(page.locator("#dicha")).toHaveAttribute("lang", "fr");
    await expect(page.locator("#autor a")).toHaveAttribute("href", /^https:\/\/tatoeba\.org\/es\/sentences\/show\/\d+$/);
    await page.getByRole("button", { name: "Cerrar" }).click(); await expect(grande).toBeHidden(); await expect(frase).toBeFocused();
    await frase.click(); await page.keyboard.press("Escape"); await expect(grande).toBeHidden();
    await frase.click(); await page.mouse.click(195, 12); await expect(grande).toBeHidden();
    // El idioma queda abierto para la próxima, y abrir otro cierra este.
    await page.reload(); await expect(frase).toBeVisible(); await page.getByText("Árabe").click(); await expect(frase).toBeHidden(); await expect(page.locator("#ar b").first()).toHaveAttribute("dir", "rtl");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
test("sin voz de ese idioma no se ofrece escuchar; con voz, la dice", async ({ page }) => {
    await page.addInitScript({ content: `window.dichas=[];const v=[{lang:"fr-FR",localService:true,name:"f"}];Object.defineProperty(window,"speechSynthesis",{value:{getVoices:()=>v,speak:(d)=>dichas.push([d.text,d.lang]),cancel(){},addEventListener(){}}});window.SpeechSynthesisUtterance=function(t){this.text=t};` });
    await page.goto("/manual/frases#ru"); await page.locator("#ru .frases button").first().click(); await expect(page.getByRole("button", { name: "Escuchar" })).toBeHidden(); await page.keyboard.press("Escape");
    await page.getByText("Francés").click(); await page.locator("#fr .frases button").first().click(); await page.getByRole("button", { name: "Escuchar" }).click();
    expect(await page.evaluate(() => (window as unknown as { dichas: string[][] }).dichas)).toEqual([[await page.locator("#dicha").textContent(), "fr-FR"]]);
});
test("sin JavaScript las frases se leen igual", async ({ browser }) => {
    const c = await browser.newContext({ javaScriptEnabled: false }), p = await c.newPage(); await p.goto("/manual/frases"); await p.getByText("Portugués").click(); await expect(p.getByText("Preciso de ajuda.")).toBeVisible(); await c.close();
});
