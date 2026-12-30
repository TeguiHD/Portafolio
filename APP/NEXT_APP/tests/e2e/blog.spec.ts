import { test, expect } from "@playwright/test";

test.setTimeout(120_000);

/** /blog: los estudios propios con su figura, el radar, los titulares del día y GitHub. */

test("el blog llega con los titulares ya escritos, incluso sin JavaScript", async ({ browser }) => {
  const contexto = await browser.newContext({ javaScriptEnabled: false });
  const page = await contexto.newPage();
  await page.goto("/blog", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toContainText("Blog");
  // Primero lo propio: los tres estudios más nuevos, cada uno con su resultado escrito.
  await expect(page.locator(".be-lista h2")).toHaveCount(3); await expect(page.locator(".be-lista a[href^='/']")).toHaveCount(3);
  // Sin scripts «Ver más» no sirve: llegan todos los titulares (el resto, dentro de <noscript>).
  expect(await page.locator(".bp-fila").count()).toBeGreaterThanOrEqual(12);
  // Visibles de verdad: no basta con que lleguen dentro de un bloque oculto del streaming.
  await expect(page.locator(".bp-fila h3").first()).toBeVisible();
  await expect(page.locator(".bp-fila h3").first()).not.toBeEmpty();
  // Sin scripts no se abre la ficha, pero cada fila lleva igual a su fuente.
  await expect(page.locator(".bp-fila a.bp-fuente").first()).toBeVisible();
  expect(await page.locator('.bp-fila a.bp-fuente[href^="http"]').count()).toBe(await page.locator(".bp-fila").count());
  await contexto.close();
});

test("temas, búsqueda y «ver más» recorren los titulares sin recargar", async ({ page }) => {
  await page.goto("/blog");
  const filas = page.locator(".bp-fila");
  await expect(filas).toHaveCount(8);
  const total = Number(await page.locator('#bp-temas button[aria-pressed="true"] small').textContent());
  if (total > 8) {
    await page.getByRole("button", { name: "Ver más titulares" }).click();
    await expect(filas).toHaveCount(Math.min(16, total));
  }
  const tema = page.locator("#bp-temas button").nth(1);
  await tema.click();
  await expect(tema).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("searchbox", { name: "Buscar en las noticias" }).fill("zzzzzzz");
  await expect(page.locator(".bp-vacio")).toBeVisible();
  await page.getByRole("button", { name: "Quitar filtros" }).click();
  await expect(filas.first()).toBeVisible();
  // El botón desaparece: el foco pasa al buscador en vez de perderse.
  await expect(page.getByRole("searchbox", { name: "Buscar en las noticias" })).toBeFocused();
  // El nombre de cada tema lleva su número separado («IA 25», no «IA25»).
  await expect(page.locator("#bp-temas button").first()).toHaveAccessibleName(/^Todo \d+$/);
  await expect(page.locator('#bp-temas button[aria-pressed="true"]')).toContainText("Todo");
});

test("«Artículos en español» deja solo esas fuentes y se puede quitar", async ({ page }) => {
  await page.goto("/blog");
  const filas = page.locator(".bp-fila"), total = page.locator("#bp-temas button").first().locator("small");
  await expect(filas.first()).toBeVisible();
  const antes = Number(await total.textContent());
  const boton = page.getByRole("button", { name: "Artículos en español" });
  await boton.click();
  await expect(boton).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => Number(await total.textContent())).toBeLessThan(antes);
  await expect(page.locator(".bp-fila h3[lang=en]")).toHaveCount(0);
  await boton.click();
  await expect.poll(async () => Number(await total.textContent())).toBe(antes);
});

test("parte con los titulares que se leen en español; los que faltan por traducir se suman con un botón", async ({ page }) => {
  await page.goto("/blog"); await expect(page.locator(".bp-fila").first()).toBeVisible();
  const sumar = page.getByRole("button", { name: /^Sumar \d+ en inglés$/ }), total = page.locator("#bp-temas button").first().locator("small");
  test.skip(!(await sumar.count()), "hoy están todos traducidos, o casi ninguno");
  await expect(page.locator(".bp-fila h3[lang=en]")).toHaveCount(0);
  const antes = Number(await total.textContent()), faltan = Number((await sumar.textContent())!.match(/\d+/)![0]);
  await sumar.click(); await expect(sumar).toHaveCount(0);
  await expect.poll(async () => Number(await total.textContent())).toBe(antes + faltan);
});

test("dice de dónde salen los titulares, con enlace a cada fuente", async ({ page }) => {
  await page.goto("/blog");
  const caja = page.locator("details.bp-origen");
  await expect(caja.getByRole("link", { name: "INCIBE-CERT" })).toBeHidden();
  await caja.locator("summary").click();
  await expect(caja.getByRole("link", { name: "INCIBE-CERT" })).toBeVisible();
  const n = Number((await caja.locator("summary").textContent())!.match(/\d+/)![0]);
  await expect(caja.locator('a[href^="https://"]')).toHaveCount(n);
});

test("la ficha de lectura abre, enlaza a la fuente y se cierra con Escape", async ({ page }) => {
  await page.goto("/blog");
  const boton = page.locator(".bp-fila h3 button").first();
  const titulo = (await boton.textContent())!.trim();
  await boton.click();
  const ficha = page.locator("dialog.bp-ficha");
  await expect(ficha).toHaveAttribute("open", "");
  await expect(ficha.locator("h2")).toHaveText(titulo);
  const enlace = ficha.getByRole("link", { name: /Leer en/ });
  await expect(enlace).toHaveAttribute("target", "_blank");
  await page.keyboard.press("Escape");
  await expect(ficha).not.toHaveAttribute("open", "");
  // Mientras se desvanece sigue mostrando la nota (antes quedaba un marco vacío).
  await expect(ficha.locator("h2")).toHaveText(titulo);
  // El foco vuelve a la fila desde la que se abrió.
  expect(await page.evaluate(() => document.activeElement?.closest(".bp-fila") !== null)).toBe(true);
});

test("la cápsula del clima se abre, pone a la materia a hacer de clima y cierra con Escape", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/blog");
  const pildora = page.getByRole("button", { name: /Abrir el detalle del tiempo|Tiempo en/ });
  await expect(pildora).toHaveAttribute("aria-expanded", "false");
  await pildora.click();
  const panel = page.getByRole("dialog", { name: "Tiempo y hora" });
  await expect(panel).toBeVisible();
  await expect(panel.getByText("Viento", { exact: false })).toBeVisible();
  await expect(panel.getByText("Amanece", { exact: false })).toBeVisible();
  await expect(panel.getByLabel("Ciudad")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(pildora).toBeFocused();
});

test("GitHub y Radar se dibujan sin errores aunque una fuente falle", async ({ page }) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(String(e)));
  await page.goto("/blog");
  await expect(page.locator("#indice")).toBeVisible();
  if (await page.getByRole("heading", { name: "En lo que trabajo" }).count()) {
    await expect(page.locator("#github .bp-repos a").first()).toHaveAttribute("href", /github\.com/);
  }
  if (await page.locator("#radar").count()) await expect(page.locator("#radar .bp-aviso")).toContainText("CISA");
  // La página ya no es «solo oscuro»: sigue el tema elegido.
  await expect(page.locator(".viva.solo-oscuro")).toHaveCount(0);
  expect(errores).toEqual([]);
});

test("a 390 px el blog no desborda y las filas se apilan", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/blog");
  await expect(page.locator(".bp-fila").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const anchos = await page.locator(".bp-fila").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
  expect(new Set(anchos).size).toBe(1);
  // Nada se sale por la derecha (el desborde lo recorta la sección: se mide el borde de cada pieza).
  const derecha = await page.evaluate(() => Math.max(...[...document.querySelectorAll(".bp-fila, .bp-buscar, .bp-orden, .bp-temas, .bg-acc")].map((e) => e.getBoundingClientRect().right)));
  expect(derecha).toBeLessThanOrEqual(390);
});

test("a 390 px cada estudio trae su resultado y la página no pide imágenes a otros sitios", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const ajenas: string[] = [], casa = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000").host;
  page.on("request", (r) => { if (r.resourceType() === "image" && /^https?:/.test(r.url()) && new URL(r.url()).host !== casa) ajenas.push(r.url()); });
  await page.goto("/blog"); await expect(page.locator(".bp-fila").first()).toBeVisible();
  for (const r of await page.locator(".be-lista p").all()) await expect(r).toBeVisible();
  await expect(page.locator(".be-figura:visible")).toHaveCount(1);
  await page.waitForTimeout(1500); expect(ajenas).toEqual([]);
});

for (const [ancho, alto] of [[390, 844], [820, 1180], [1440, 900]] as const) {
  test(`el panel del clima cabe entero en la pantalla (${ancho} px)`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await page.goto("/blog");
    await page.locator(".cp-pildora").click();
    const caja = (await page.getByRole("dialog", { name: "Tiempo y hora" }).boundingBox())!;
    expect(caja.x).toBeGreaterThanOrEqual(0);
    expect(caja.x + caja.width).toBeLessThanOrEqual(ancho);
  });
}

test.describe("en el celular", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("apoyar el dedo para desplazar no cierra la cápsula del clima", async ({ page }) => {
    await page.goto("/blog");
    await page.locator(".cp-pildora").tap();
    const panel = page.getByRole("dialog", { name: "Tiempo y hora" });
    await expect(panel).toBeVisible();
    // El dedo se apoya fuera del panel y el navegador se queda con el gesto para desplazar.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 200, y: 150 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    await page.waitForTimeout(400);
    await expect(panel).toBeVisible();
  });
});

test("en tema claro se leen el cielo de la cápsula, el radar y los avisos", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("tema", "claro"); } catch { /* sin almacenamiento */ } });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/blog");
  await expect(page.locator("html")).toHaveAttribute("data-tema", "claro");
  await page.locator(".cp-pildora").click();
  await expect(page.locator(".cp-ahora .it")).toBeVisible({ timeout: 12_000 });
  // Los avisos del radar aparecen al entrar en pantalla: se miden ya revelados.
  if (await page.locator("#radar").count()) {
    await page.locator("#radar .bp-aviso").scrollIntoViewIfNeeded();
    await expect(page.locator("#radar .bp-aviso")).toHaveCSS("opacity", "1");
  }
  const peores = await page.evaluate(() => {
    const color = (v: string): number[] => {
      v = v.trim();
      if (v.startsWith("#")) { const h = v.length === 4 ? [...v.slice(1)].map((c) => c + c).join("") : v.slice(1, 7); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
      return (v.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    };
    const lum = (c: number[]) => { const f = (x: number) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const razon = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const mezcla = (c: number[], f: number[], op: number) => c.map((x, i) => x * op + f[i] * (1 - op));
    const fondo = color(getComputedStyle(document.documentElement).getPropertyValue("--fondo"));
    const panel = color(getComputedStyle(document.querySelector(".cp-panel")!).backgroundColor);
    // Dibujo (3:1): las piezas del ícono grande y el astro del arco, contra el panel.
    const piezas = [...document.querySelectorAll<SVGElement>(".cp-ahora .it *, .cp-astro")].map((e) => getComputedStyle(e))
      .flatMap((s) => [s.fill, s.stroke]).filter((v) => v && v !== "none" && !v.includes("url") && v !== "rgba(0, 0, 0, 0)");
    const dibujo = Math.min(...piezas.map((v) => razon(color(v), panel)));
    // Texto (4,5:1): lo que dice el radar y los avisos, con su opacidad.
    const texto = [...document.querySelectorAll<HTMLElement>(".ra-veredicto, .ra-lista summary span, .ra-lista summary b, .ra-versiones span, .bp-aviso, .cp-nota")].map((e) => {
      const s = getComputedStyle(e), sobre = e.closest(".cp-panel") ? panel : fondo;
      return razon(mezcla(color(s.color), sobre, Number(s.opacity)), sobre);
    });
    return { dibujo, texto: Math.min(...texto) };
  });
  expect(peores.dibujo, "contraste del cielo dibujado").toBeGreaterThanOrEqual(3);
  expect(peores.texto, "contraste del radar y los avisos").toBeGreaterThanOrEqual(4.5);
});

test("en el computador, señalar un estudio muestra su figura al lado, sin mover la página", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto("/blog");
  const filas = page.locator(".be-lista a"), figuras = page.locator(".be-figura"), alto = () => page.locator(".be-cuerpo").evaluate((e) => e.getBoundingClientRect().height);
  await expect(figuras).toHaveCount(3); await expect(figuras.nth(0)).toBeVisible(); await expect(figuras.nth(2)).toBeHidden();
  const antes = await alto();
  await expect(async () => { await page.mouse.move(5, 5); await filas.nth(2).hover(); await expect(figuras.nth(2)).toBeVisible({ timeout: 500 }); }).toPass();
  await expect(figuras.nth(0)).toBeHidden(); expect(await alto()).toBe(antes);
  // Con el teclado, igual; y la figura no agrega paradas al recorrido.
  await page.mouse.move(5, 5); // si la página se desplaza con el foco, el puntero quieto quedaría señalando otra fila
  await filas.nth(1).focus(); await expect(figuras.nth(1)).toBeVisible();
  await page.keyboard.press("Tab"); await expect(filas.nth(2)).toBeFocused();
  await page.keyboard.press("Tab"); await expect(page.getByRole("link", { name: "Todos los estudios" })).toBeFocused();
  // Tocar la figura lleva a su estudio.
  const destino = await filas.nth(2).getAttribute("href"); await figuras.nth(2).click(); await expect(page).toHaveURL(new RegExp(`${destino}$`));
});

test("el radar responde por los programas que se marcan y los recuerda", async ({ page }) => {
  await page.goto("/blog");
  const radar = page.locator("#radar");
  test.skip(!(await radar.count()), "el catálogo de CISA no respondió");
  await radar.scrollIntoViewIfNeeded();
  const marcados = radar.locator(".ra-marcar input:checked"), abrir = () => radar.locator(".ra-marcar > summary").click();
  // La respuesta va antes que las casillas, que parten plegadas.
  await expect(radar.locator(".ra-veredicto")).toBeVisible(); await expect(radar.getByRole("checkbox").first()).toBeHidden(); await abrir();
  const casilla = (n: string) => radar.getByRole("checkbox", { name: n, exact: true });
  await expect(marcados).toHaveCount(4);
  await expect(radar.locator(".ra-veredicto")).not.toBeEmpty();
  await casilla("Moodle").check(); await casilla("PHP").check();
  await expect(marcados).toHaveCount(6);
  // Lo marcado aparece en la respuesta: con fallas, con una versión por vencer o entre los que están tranquilos.
  for (const n of ["Moodle", "PHP"]) await expect(radar.locator(".ra-lista")).toContainText(n);
  // Un programa con fallas dice qué hacer sin abrirlo, y al abrirlo están los códigos con su enlace.
  const primero = radar.locator(".ra-lista details").first();
  await expect(primero.locator("summary em")).toBeVisible();
  await primero.locator("summary").click();
  await expect(primero.locator('a[href^="https://nvd.nist.gov/vuln/detail/CVE-"]').first()).toBeVisible();
  await expect(radar.locator(".ra-marcar > summary")).toContainText("Moodle");
  await page.reload(); await abrir();
  await expect(marcados).toHaveCount(6);
  await expect(casilla("Moodle")).toBeChecked();
  while (await marcados.count()) await marcados.first().uncheck();
  await expect(radar.locator(".ra-veredicto")).toContainText("Marca al menos un programa");
});

test.describe("el radar con cualquier programa", () => {
  test.use({ serviceWorkers: "block" });
  test("sugiere al escribir, agrega con el teclado, recuerda y quita", async ({ page }) => {
    const pedidos: unknown[] = [];
    await page.route("**/api/pulse/radar/indice", (r) => r.fulfill({ json: { programas: [{ c: "p:zoom", n: "Zoom" }, { c: "p:zoomtext", n: "ZoomText" }] } }));
    await page.route("**/api/pulse/radar/programa", (r) => { const d = r.request().postDataJSON() as { id?: string; q?: string }; pedidos.push(d); return r.fulfill({ json: {
      clave: d.id ?? "q:anydesk", nombre: d.id ? "Zoom" : "AnyDesk", al: "2026-12-26", uso: { total: 0, ultimas: [] }, parecidas: [], versiones: [], faltan: [],
      graves: { total: 1, lista: [{ cve: "CVE-2026-109390", producto: "AnyDesk", versiones: "8.0.0 <8.0.3", puntaje: 9.8, epss: 1.61, fecha: "2026-10-12", que: "permite ejecutar código ajeno en el equipo" }] },
    } }); });
    await page.goto("/blog");
    test.skip(!(await page.locator("#radar").count()), "el catálogo de CISA no respondió");
    const campo = page.getByRole("combobox", { name: "Otro programa" });
    await campo.click(); await campo.fill("zo");
    await expect(page.getByRole("option")).toHaveCount(2);
    await campo.press("ArrowDown");
    await expect(page.getByRole("option", { name: "Zoom", exact: true })).toHaveAttribute("aria-selected", "true");
    await campo.press("Enter");
    const ficha = page.locator(".ra-abierta", { hasText: "Zoom" });
    await expect(ficha).toBeVisible();
    await expect(campo).toHaveAttribute("aria-expanded", "false");
    // Un nombre que no está entre los conocidos se busca tal como se escribió.
    await campo.fill("AnyDesk"); await campo.press("Enter");
    const otra = page.locator(".ra-abierta", { hasText: "AnyDesk" }).last();
    await expect(page.locator(".ra-abierta")).toHaveCount(2);
    await otra.locator("summary").click();
    await expect(otra).toContainText("de la 8.0.0 a antes de la 8.0.3");
    await expect(otra).toContainText("Gravedad 9,8 de 10");
    expect(pedidos).toEqual([{ id: "p:zoom" }, { q: "AnyDesk" }]);
    await page.reload();
    await page.locator("#radar").scrollIntoViewIfNeeded();
    await expect(page.locator(".ra-abierta")).toHaveCount(2);
    await page.locator(".ra-abierta").first().locator("summary").click();
    await page.getByRole("button", { name: "Quitar Zoom" }).click();
    await expect(page.locator(".ra-abierta")).toHaveCount(1);
    await expect(campo).toBeFocused();
  });
  test("la ficha de verdad responde, y lo que no es un nombre se rechaza", async ({ request }) => {
    const pedir = (data: unknown, headers: Record<string, string> = {}) => request.post("/api/pulse/radar/programa", { data, headers });
    const r = await pedir({ id: "p:firefox" });
    test.skip(r.status() === 503, "las fuentes no respondieron");
    expect(r.status()).toBe(200); expect(await r.json()).toMatchObject({ clave: "p:firefox", nombre: "Firefox" });
    expect((await pedir({ q: "<<>>" })).status()).toBe(404);
    expect((await pedir({ id: "p:../../x" })).status()).toBe(404);
    expect((await pedir({})).status()).toBe(400);
    expect((await pedir({ q: "x".repeat(2000) })).status()).toBe(413);
    expect((await pedir({ q: "zoom" }, { "sec-fetch-site": "cross-site" })).status()).toBe(403);
  });
});

test("el radar dice qué es nuevo desde la última visita", async ({ page }) => {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem("ya")) { localStorage.setItem("radar-visita", JSON.stringify({ al: "2026-01-01", antes: null })); sessionStorage.setItem("ya", "1"); } } catch { /* sin almacenamiento */ } });
  await page.goto("/blog");
  test.skip(!(await page.locator("#radar .ra-lista details").count()), "sin fallas para los programas de entrada");
  await expect(page.locator(".ra-veredicto")).toContainText("desde tu última visita");
  // Recargar el mismo día no lo borra.
  await page.reload();
  await expect(page.locator(".ra-veredicto")).toContainText("desde tu última visita");
});

test.describe("la ficha y lo que agrega", () => {
  test.use({ serviceWorkers: "block" }); // si no, la petición sale del service worker y no pasa por page.route
  test("la ficha suma lo esencial, notas sobre lo mismo y lo último de la fuente", async ({ page }) => {
    await page.route("**/api/pulse/nota?*", (r) => r.fulfill({ json: r.request().url().includes("leer=1")
      ? { puntos: ["Primer punto de prueba con lo que pasó.", "Segundo punto de prueba con a quién afecta."] }
      : { recientes: [{ titulo: "Otra nota del mismo medio", url: "https://example.com/otra", fecha: "2026-12-20T12:00:00.000Z", idioma: "es" }] } }));
    await page.goto("/blog");
    await page.locator(".bp-fila h3 button").first().click();
    const ficha = page.locator("dialog.bp-ficha");
    await expect(ficha.locator(".bp-esencial li")).toHaveCount(2);
    await expect(ficha.locator(".bp-esencial-nota")).toContainText("IA");
    const otra = ficha.getByRole("link", { name: "Otra nota del mismo medio" });
    await expect(otra).toHaveAttribute("rel", /noopener/);
    await expect(ficha.locator("time[datetime^='2026-12-20']")).toHaveText("20 dic");
  });

  test("si no se puede leer el artículo, la ficha queda completa sin ese bloque", async ({ page }) => {
    await page.route("**/api/pulse/nota?*", (r) => r.fulfill({ status: 503, json: { error: "x" } }));
    await page.goto("/blog");
    await page.locator(".bp-fila h3 button").first().click();
    const ficha = page.locator("dialog.bp-ficha");
    await expect(ficha.locator(".bp-esencial")).toBeHidden();
    await expect(ficha.getByRole("link", { name: /Leer en/ })).toBeVisible();
  });

  test("una nota sobre lo mismo se abre en la misma ficha, desde arriba", async ({ page }) => {
    await page.route("**/api/pulse/nota?*", (r) => r.fulfill({ json: { recientes: [], puntos: [] } }));
    await page.goto("/blog");
    const ficha = page.locator("dialog.bp-ficha"), otras = ficha.locator(".bp-seguir button"), filas = page.locator(".bp-fila h3 button");
    // No todas las notas tienen una pareja ese día: se busca entre las primeras.
    let hay = false;
    for (let i = 0; i < 12 && !hay; i++) { await filas.nth(i).click(); await expect(ficha).toHaveAttribute("open", ""); hay = (await otras.count()) > 0; if (!hay) { await page.keyboard.press("Escape"); await expect(ficha).not.toHaveAttribute("open", ""); } }
    test.skip(!hay, "hoy ninguna de las primeras notas se cruza con otra");
    const titulo = (await otras.first().textContent())!;
    await otras.first().click();
    await expect(ficha.locator("h2")).toHaveText(titulo);
    await expect(ficha.locator("h2")).toBeFocused();
    expect(await ficha.evaluate((d) => d.scrollTop)).toBe(0);
  });
});

test("la nota se pide por su clave: una cualquiera no abre nada", async ({ request }) => {
  for (const n of ["", "zzzz", "0000000000000000", "https://example.com"]) expect((await request.get(`/api/pulse/nota?n=${encodeURIComponent(n)}`)).status(), n).toBe(404);
});

for (const [ancho, alto] of [[1366, 768], [390, 844], [320, 640]] as const) {
  test(`el panel del tiempo cabe entero en ${ancho} × ${alto}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await page.goto("/blog");
    await page.locator(".cp-pildora").click();
    const panel = page.locator(".cp-panel");
    await expect(panel.locator(".cp-ahora .it")).toBeVisible({ timeout: 12_000 });
    await panel.evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
    const c = (await panel.boundingBox())!;
    expect(c.width).toBeLessThanOrEqual(360);
    expect(c.height).toBeLessThanOrEqual(410);
    // Nada de la página queda por encima del panel.
    expect(await panel.evaluate((e) => { const r = e.getBoundingClientRect(), y = Math.min(r.bottom, innerHeight) - 24; return [0.15, 0.5, 0.85].every((k) => e.contains(document.elementFromPoint(r.x + r.width * k, y))); })).toBe(true);
    expect(c.x).toBeGreaterThanOrEqual(0); expect(c.x + c.width).toBeLessThanOrEqual(ancho);
  });
}

test("antes de saber cómo está el cielo no se dibuja un sol", async ({ page }) => {
  let soltar = () => {}; const espera = new Promise<void>((r) => { soltar = r; });
  await page.route("**/api/pulse/context?*", async (r) => { await espera; await r.continue(); });
  await page.goto("/blog"); await expect(page.locator(".cp-pildora-sin")).toBeVisible(); await expect(page.locator(".cp-pildora svg")).toHaveCount(0);
  soltar(); await expect(page.locator(".cp-pildora svg")).toBeVisible({ timeout: 12_000 }); await expect(page.locator(".cp-pildora-sin")).toHaveCount(0);
});

for (const ancho of [360, 390, 412]) {
  test(`al llegar el tiempo y la campana, la página no se mueve a ${ancho} px`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 844 });
    await page.addInitScript(() => { const w = window as unknown as { saltos: number }; w.saltos = 0; new PerformanceObserver((l) => { for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) w.saltos += e.value; }).observe({ type: "layout-shift", buffered: true }); });
    await page.goto("/blog"); await expect(page.locator(".cp-pildora-grados")).toHaveText(/\d/, { timeout: 12_000 }); await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window as unknown as { saltos: number }).saltos)).toBeLessThan(0.1);
  });
}
