// La imagen propia de cada herramienta en su tarjeta para compartir: el lado del resultado, con un ejemplo ya hecho.
// Quedan en scripts/assets/tarjetas/herramienta-<slug>.webp y las pone scripts/tarjetas.ts. Los ejemplos son inventados.
//   node scripts/capturas-tarjetas.mjs [https://sitio] [filtro] [carpeta]
import { createRequire } from "node:module"; import { mkdirSync, readFileSync, statSync } from "node:fs"; import { join, resolve } from "node:path";
const pide = createRequire(join(process.cwd(), "package.json")), { chromium } = pide("playwright"), sharp = pide("sharp");
const [sitio = "https://devnico.cl", filtro, carpeta = "scripts/assets/tarjetas"] = process.argv.slice(2), salida = resolve(carpeta); mkdirSync(salida, { recursive: true });

/** El lado de la derecha de la mesa: ahí queda el resultado. */
const DERECHO = ".md > .md-lado:nth-child(2)", IZQUIERDO = ".md > .md-lado:nth-child(1)";
const ejemplo = async (p) => { await p.getByRole("button", { name: /^(Probar con|Ver) (un|una|el) .*ejemplo/ }).first().click(); };
/** La mesa entera, angosta: la imagen arriba y debajo lo que se le puede hacer. Es como se ve en un teléfono, y se lee en una tarjeta. */
const ENTERA = { antes: ejemplo, ver: ".md", ancho: 660, pausa: 3000 };
/** Qué hacer antes de la foto y de qué parte sacarla. Sin `ver`, el lado del resultado; sin `antes`, tal como abre. */
const VISTAS = {
    "amigo-secreto": { ver: IZQUIERDO }, "censurar-imagen": { ...ENTERA, antes: async (p) => { await ejemplo(p); await p.getByRole("button", { name: "Buscar caras y datos" }).click(); }, pausa: 15000 },
    "boleta-honorarios": { antes: async (p) => { await p.locator("select").first().selectOption("2027"); } }, "comparar-textos": { ancho: 600 },
    "comprimir-imagen": ENTERA, "comprimir-pdf": { antes: ejemplo, pausa: 4000 }, "convertir-ico": ENTERA, "convertir-imagen": ENTERA,
    dns: { antes: async (p) => { await p.getByLabel(/Dominio o IP/).fill("iana.org"); await p.getByRole("button", { name: "Consultar" }).click(); }, pausa: 6000 },
    "editar-word": { antes: async (p) => { await ejemplo(p); await p.locator(".canvas-page").first().waitFor(); }, ver: ".wd", ancho: 760, pausa: 1500 },
    "entender-carta": { antes: ejemplo, pausa: 2500 }, favicon: ENTERA,
    "esteganografia-imagen": { antes: async (p) => { await ejemplo(p); await p.locator(".md-lado textarea").first().fill("Nos vemos a las ocho donde siempre."); await p.getByRole("button", { name: "Esconder el mensaje" }).click(); }, pausa: 3000 },
    "firmar-pdf": { antes: ejemplo, ver: IZQUIERDO, pausa: 3000 }, "imagen-a-texto": { antes: ejemplo, pausa: 14000 }, "imagenes-a-pdf": { antes: ejemplo, ver: IZQUIERDO, pausa: 3000 },
    "marca-agua": ENTERA, metadatos: { antes: ejemplo, pausa: 3000 }, "organizar-pdf": { antes: ejemplo, ver: IZQUIERDO, pausa: 4000 }, "paleta-colores": ENTERA,
    "pdf-a-imagenes": { antes: ejemplo, ver: IZQUIERDO, pausa: 4000 }, "quitar-fondo": { ...ENTERA, pausa: 25000 }, "recortar-imagen": ENTERA, redimensionar: ENTERA,
    "nombre-de-negocio": { antes: async (p) => { await p.getByLabel("Cómo se llamaría").fill("Café Ñuñoa Sur"); await p.getByRole("button", { name: "Revisar" }).click(); }, pausa: 5000 },
    "pistas-grabacion": { antes: ejemplo, pausa: 25000 }, "quien-me-contacta": { antes: async (p) => { await p.getByLabel(/Teléfono, correo/).fill("809 123 456"); await p.getByRole("button", { name: "Revisar" }).click(); } },
    "segundos-temblor": { pausa: 5000 }, "ubicar-foto": { antes: async (p) => { await ejemplo(p); await p.getByRole("button", { name: "Estimar la zona" }).click(); await p.locator(".uf-zona:not(:empty)").waitFor({ timeout: 120000 }); }, pausa: 4000 },
    "repasar-apuntes": { antes: ejemplo, pausa: 2500 }, "uf-utm": { ver: IZQUIERDO } /* sin el valor del día: la tarjeta dura meses */, "unir-pdf": { antes: ejemplo, ver: IZQUIERDO, pausa: 3500 },
};
/** Sin imagen propia: no tienen nada que mostrar hasta que alguien las usa. */
const SIN = new Set(["reverse-shell"]);

const slugs = [...readFileSync("src/lib/tool-registry.ts", "utf8").matchAll(/slug: "([^"]+)"/g)].map((m) => m[1]).filter((s) => !SIN.has(s) && (!filtro || new RegExp(filtro).test(s))), cola = [...slugs], mal = [];
const nav = await chromium.launch({ channel: "chrome", args: ["--hide-scrollbars"] }); let peso = 0;
await Promise.all([0, 1].map(async () => {
    for (let s; (s = cola.shift());) {
        const { antes, ver = DERECHO, pausa = 600, ancho = 1040 } = VISTAS[s] ?? {};
        const c = await nav.newContext({ viewport: { width: ancho, height: 900 }, deviceScaleFactor: 2, colorScheme: "light", locale: "es-CL", timezoneId: "America/Santiago", reducedMotion: "reduce" });
        // Sin adornos de temporada (la imagen dura todo el año) y sin contar la visita.
        await c.addInitScript(() => { localStorage.setItem("devnico:no-contar", "1"); localStorage.setItem("tema", "claro"); });
        try {
            const p = await c.newPage(), r = await p.goto(`${sitio}/herramientas/${s}`, { waitUntil: "load" }); if (!r.ok()) throw new Error(`responde ${r.status()}`);
            await p.addStyleTag({ content: ".nb-caja,nav[aria-label='Ruta de navegación'],.hc-acciones,.hc-barra{display:none!important}.md .md-lado{border:0!important}" + `${ver}{padding:30px 32px!important;background:var(--fondo)!important}` });
            await p.evaluate(() => { delete document.documentElement.dataset.temporada; return document.fonts.ready; }); await p.waitForTimeout(900); await antes?.(p); await p.waitForTimeout(pausa);
            await p.evaluate(() => { document.activeElement?.blur(); }); const parte = p.locator(ver).first(); await parte.scrollIntoViewIfNeeded(); const foto = await parte.screenshot({ animations: "disabled" }), { width, height } = await sharp(foto).metadata();
            // Hasta lo último que se ve: un lado estirado por el de al lado deja un vacío abajo.
            const fin = 2 * await parte.evaluate((e) => Math.max(...[...e.querySelectorAll("*")].filter((x) => !x.childElementCount && x.getClientRects().length).map((x) => x.getBoundingClientRect().bottom)) - e.getBoundingClientRect().top + 48);
            // Desde arriba y un poco más alta que ancha: en la tarjeta sigue más allá del borde.
            const alto = Math.min(height, Math.round(fin), Math.round(width * 1.1)), destino = join(salida, `herramienta-${s}.webp`); await sharp(foto).extract({ left: 0, top: 0, width, height: alto }).resize(Math.min(width, 1040)).webp({ quality: 82, effort: 6 }).toFile(destino); peso += statSync(destino).size;
        } catch (e) { mal.push(`${s}: ${String(e.message ?? e).split("\n")[0].slice(0, 160)}`); }
        await c.close();
    }
}));
await nav.close(); console.log(`${slugs.length - mal.length} de ${slugs.length}, ${Math.round(peso / 1024)} KB en total`); if (mal.length) { console.log(mal.join("\n")); process.exitCode = 1; }
