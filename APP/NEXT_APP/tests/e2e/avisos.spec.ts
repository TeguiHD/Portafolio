import { expect, test, type Page } from "@playwright/test";

/** El navegador de pruebas no tiene servicio de avisos: se simula la suscripción y se mira lo que la página pide. */
async function conAvisos(page: Page, { activo = false } = {}) {
    const pedidos: { que: string; cuerpo: Record<string, unknown> }[] = [];
    await page.addInitScript((inicial) => {
        const w = window as unknown as { __sub: unknown };
        const hacer = () => ({ endpoint: "https://fcm.googleapis.com/fcm/send/prueba", options: {}, toJSON: () => ({ endpoint: "https://fcm.googleapis.com/fcm/send/prueba", keys: { auth: "YQ", p256dh: "Yg" } }), unsubscribe: async () => { w.__sub = null; return true; } });
        w.__sub = inicial ? hacer() : null;
        Object.defineProperty(Notification, "permission", { get: () => "granted" });
        PushManager.prototype.getSubscription = async () => w.__sub as PushSubscription;
        PushManager.prototype.subscribe = async () => { w.__sub = hacer(); return w.__sub as PushSubscription; };
    }, activo);
    await page.route("**/api/pulse/push/**", async (r) => {
        const que = new URL(r.request().url()).pathname.split("/").pop()!;
        const cuerpo = r.request().postDataJSON() as Record<string, unknown> | null;
        pedidos.push({ que, cuerpo: cuerpo ?? {} });
        const respuesta = que === "public-key" ? { publicKey: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U" }
            : que === "estado" ? { prefs: activo ? { temas: ["ai"], ritmo: "diario", zona: "America/Santiago" } : null } : { success: true, prefs: cuerpo?.prefs };
        await r.fulfill({ json: respuesta });
    });
    return pedidos;
}

test("los avisos se eligen por tema y ritmo antes de activarse, y se pueden probar y apagar", async ({ page }) => {
    const pedidos = await conAvisos(page);
    await page.goto("/blog");
    await page.getByRole("button", { name: "Avisarme de novedades" }).click();
    const d = page.getByRole("dialog", { name: "¿De qué te aviso?" });
    await expect(d).toBeVisible();
    for (const t of ["Seguridad", "IA", "Desarrollo", "Chile"]) await expect(d.getByRole("checkbox", { name: new RegExp(`^${t}`) })).toBeChecked();
    await d.getByRole("checkbox", { name: /^Chile/ }).uncheck();
    await d.getByRole("radio", { name: /^Un resumen al día/ }).check();
    await d.getByRole("button", { name: "Activar avisos" }).click();
    await expect(page.getByRole("dialog").getByRole("status")).toContainText("avisos activos");
    expect(pedidos.find((p) => p.que === "subscribe")?.cuerpo.prefs).toMatchObject({ temas: ["security", "ai", "dev"], ritmo: "diario" });
    await page.getByRole("button", { name: "Probar uno" }).click();
    await expect(page.getByRole("dialog").getByRole("status")).toContainText("Enviado");
    await page.getByRole("dialog").getByRole("button", { name: "Apagar", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("status")).toContainText("Avisos apagados");
    expect(pedidos.map((p) => p.que)).toContain("unsubscribe");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Avisarme de novedades" })).toBeFocused();
});

test("«Ajustar avisos» desde una notificación abre las preferencias guardadas y limpia la dirección", async ({ page }) => {
    await conAvisos(page, { activo: true });
    // Quien recibe un aviso ya visitó el sitio: su service worker está registrado.
    await page.goto("/blog");
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.goto("/blog?avisos=1");
    const d = page.getByRole("dialog", { name: "Tus avisos" });
    await expect(d).toBeVisible();
    await expect(d.getByRole("checkbox", { name: /^IA/ })).toBeChecked();
    await expect(d.getByRole("checkbox", { name: /^Seguridad/ })).not.toBeChecked();
    await expect(d.getByRole("radio", { name: /^Un resumen al día/ })).toBeChecked();
    expect(new URL(page.url()).search).toBe("");
});

test("el diálogo cabe entero en un celular chico y sin temas no deja guardar", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const pedidos = await conAvisos(page);
    await page.goto("/blog");
    await page.getByRole("button", { name: "Avisarme de novedades" }).click();
    const d = page.getByRole("dialog");
    const caja = (await d.boundingBox())!;
    expect(caja.x).toBeGreaterThanOrEqual(0);
    expect(caja.x + caja.width).toBeLessThanOrEqual(320);
    expect(await d.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    for (const c of await d.getByRole("checkbox").all()) await c.uncheck();
    await d.getByRole("button", { name: "Activar avisos" }).click();
    await expect(d.getByRole("status")).toContainText("Elige al menos un tema");
    expect(pedidos.map((p) => p.que)).not.toContain("subscribe");
});

test("la API de avisos rechaza direcciones ajenas, otros sitios y cuerpos raros", async ({ request }) => {
    const mandar = (que: string, data: unknown, headers: Record<string, string> = {}) => request.post(`/api/pulse/push/${que}`, { data: data as object, headers });
    expect((await mandar("subscribe", { subscription: { endpoint: "https://malo.example/x", keys: { auth: "a", p256dh: "b" } } })).status()).toBe(400);
    expect((await mandar("subscribe", { subscription: {} }, { "sec-fetch-site": "cross-site" })).status()).toBe(403);
    expect((await mandar("estado", { endpoint: "x".repeat(5000) })).status()).toBe(413);
    expect((await mandar("probar", { endpoint: "https://fcm.googleapis.com/fcm/send/no-existe" })).status()).toBe(404);
    expect(await (await mandar("estado", { endpoint: "https://fcm.googleapis.com/fcm/send/no-existe" })).json()).toEqual({ prefs: null });
});
