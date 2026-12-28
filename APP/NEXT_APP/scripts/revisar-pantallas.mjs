/**
 * Mira cada página en ocho tamaños y dos navegadores, y anota lo que se ve mal: página que se corre de lado, texto cortado, texto
 * encima de otro, controles chicos para el dedo, letra ilegible y errores de consola.
 *
 *   node scripts/revisar-pantallas.mjs <carpeta> [base] [filtro de rutas] [chromium|firefox]
 *
 * Las rutas salen del sitemap. En la carpeta queda hallazgos.json y una captura de cada página que tenga algo.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, firefox } from "playwright";

const [, , carpeta, base = "http://localhost:3000", filtro = "", cual = "chromium"] = process.argv;
if (!carpeta) { console.error("Falta la carpeta de salida."); process.exit(2); }
mkdirSync(carpeta, { recursive: true });
/** Lo que se repite con otros datos se mira una vez: las fichas del índice y las del blog comparten plantilla. */
const REPETIDAS = [/^\/indice-web-chilena\/(?!metodologia|revisa|prensa|dmarc|municipalidades$|universidades$)[^/]+/, /^\/indice-web-chilena\/[^/]+\/.+/, /^\/blog\/.+/];
const TOQUE = [[360, 780], [320, 640], [412, 915], [844, 390]], MOUSE = [[1366, 768], [768, 1024], [1024, 768], [1920, 1080]];

/** Corre dentro de la página. Devuelve [qué pasa, dónde, detalle]. */
function mirar(dedo) {
    const sale = [], ancho = document.documentElement.clientWidth, visto = new Map();
    const nombre = (e) => { const c = [...e.classList].slice(0, 2).join("."); return `${e.tagName.toLowerCase()}${e.id && !/[:«_]/.test(e.id) ? `#${e.id}` : ""}${c ? `.${c}` : ""}`; };
    const camino = (e) => { const p = e.parentElement; return `${p && p !== document.body ? `${nombre(p)} > ` : ""}${nombre(e)}`; };
    const estilo = (e) => { let s = visto.get(e); if (!s) visto.set(e, s = getComputedStyle(e)); return s; };
    /** Escondido para la vista pero no para el lector de pantalla: una caja de 1 px recortada. */
    const callado = (e) => { for (let p = e; p && p !== document.body; p = p.parentElement) if (estilo(p).clipPath === "inset(50%)") return true; return false; };
    const fuera = (e) => callado(e) || !!e.closest("[aria-hidden='true'], [inert], .ia-oculto, .sr-only, svg, canvas, model-viewer, [hidden]") || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
    const ancla = (e) => { for (let p = e; p && p !== document.body; p = p.parentElement) if (["fixed", "sticky"].includes(estilo(p).position)) return true; return false; };
    /** ¿Se ven los dos a la vez en ese punto? No si entre ellos hay un fondo opaco o si un cuadro con desplazamiento deja a uno fuera. */
    const juntosALaVista = (ea, eb, x, y) => {
        scrollTo({ top: scrollY + y - innerHeight / 2, behavior: "instant" }); const dy = eb.ownerDocument.scrollingElement.scrollTop - alto0, pila = document.elementsFromPoint(x, y - dy), ia = pila.indexOf(ea), ib = pila.indexOf(eb);
        const tapa = (e) => { const s = estilo(e), m = s.backgroundColor.match(/[\d.]+/g) ?? []; return s.backgroundImage !== "none" || (m.length > 0 && (m.length < 4 || Number(m[3]) > 0.85)); };
        // El texto que se sale de su propia caja no aparece en la pila: ahí se mira si alguien lo recorta.
        const dentro = (e) => { const b = e.getBoundingClientRect(); return x >= b.left && x <= b.right && y - dy >= b.top && y - dy <= b.bottom; }, asoma = (e) => { if (dentro(e)) return false; for (let p = e; p && p !== document.body; p = p.parentElement) if (!/visible/.test(estilo(p).overflowX) && !dentro(p)) return false; return true; };
        const ve = ia >= 0 && ib >= 0 ? !pila.slice(Math.min(ia, ib), Math.max(ia, ib)).some(tapa) : (ia >= 0 || asoma(ea)) && (ib >= 0 || asoma(eb)); scrollTo({ top: alto0, behavior: "instant" }); return ve;
    }, alto0 = scrollY;
    const di = (que, e, d = "") => { if (sale.filter((s) => s[0] === que).length < 6) sale.push([que, camino(e), d]); };
    if (document.documentElement.scrollWidth > ancho + 1) di("se corre de lado", document.documentElement, `${document.documentElement.scrollWidth - ancho} px`);
    const textos = [], anda = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = anda.nextNode(); n; n = anda.nextNode()) {
        if (!n.data.trim()) continue; const e = n.parentElement; if (!e || /^(SCRIPT|STYLE|NOSCRIPT|OPTION|TITLE)$/.test(e.tagName) || fuera(e)) continue;
        const r = document.createRange(); r.selectNodeContents(n); const cajas = [...r.getClientRects()].filter((c) => c.width > 1 && c.height > 1); if (!cajas.length) continue;
        const s = estilo(e); if (parseFloat(s.fontSize) < 12) di("letra chica", e, s.fontSize);
        // Cortado por quien lo contiene, sin forma de correrlo.
        for (let p = e; p && p !== document.documentElement; p = p.parentElement) {
            const t = estilo(p); if (/auto|scroll/.test(t.overflowX)) break; if (t.textOverflow === "ellipsis" || t.position === "fixed") break;
            if (/hidden|clip/.test(t.overflowX) || p === document.body) { const b = p === document.body ? { left: 0, right: ancho } : p.getBoundingClientRect(), pasa = Math.max(...cajas.map((c) => Math.max(c.right - b.right, b.left - c.left))); if (pasa > 3) { di("texto cortado", e, `${Math.round(pasa)} px: ${n.data.trim().slice(0, 40)}`); break; } }
        }
        if (!ancla(e)) for (const c of cajas) textos.push([c, e, n]);
    }
    // Texto encima de texto: se barre de arriba abajo.
    textos.sort((a, b) => a[0].top - b[0].top);
    for (let i = 0; i < textos.length; i++) for (let j = i + 1; j < textos.length && textos[j][0].top < textos[i][0].bottom - 3; j++) {
        const [a, ea, na] = textos[i], [b, eb, nb] = textos[j]; if (na === nb || ea.contains(eb) || eb.contains(ea)) continue;
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 4 && h > 0.45 * Math.min(a.height, b.height) && juntosALaVista(ea, eb, Math.max(a.left, b.left) + w / 2, Math.max(a.top, b.top) + h / 2)) di("texto encima de texto", ea, `«${na.data.trim().slice(0, 24)}» con «${nb.data.trim().slice(0, 24)}»`);
    }
    for (const e of document.querySelectorAll("button, select, textarea, input:not([type=hidden]), [role=button], [role=tab], a[href]")) {
        if (fuera(e)) continue; const b = e.getBoundingClientRect(); if (!b.width || !b.height) continue;
        if (!ancla(e) && (b.right > ancho + 3 || b.left < -3)) { let p = e.parentElement; while (p && p !== document.body && !/auto|scroll/.test(estilo(p).overflowX)) p = p.parentElement; if (!p || p === document.body) di("control fuera de la pantalla", e, `${Math.round(Math.max(b.right - ancho, -b.left))} px`); }
        // WCAG 2.5.8: 24 px, o el doble de aire. Un enlace dentro de un párrafo no cuenta, y un radio cuenta con su rótulo.
        if (dedo) { const o = e.closest("label") ?? (e.id && document.querySelector(`label[for="${CSS.escape(e.id)}"]`)) ?? null, q = o ? o.getBoundingClientRect() : b; if (Math.min(Math.max(q.width, b.width), Math.max(q.height, b.height)) < 23.5 && !(e.tagName === "A" && estilo(e).display.startsWith("inline"))) di("control chico", e, `${Math.round(b.width)} × ${Math.round(b.height)}`); }
    }
    return sale;
}

// Con ENSAYO=1 se estropea cada página a propósito, para comprobar que el revisor lo ve.
const estropear = () => { for (const e of document.querySelectorAll("main div:has(> h2 + p)")) e.style.cssText += ";display:flex;width:300px;overflow:hidden"; };
const mapa = await (await fetch(`${base}/sitemap.xml`, { headers: { "user-agent": "revision-portafolio/1.0" } })).text(), una = new Set();
const rutas = [...mapa.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname).filter((r) => new RegExp(filtro).test(r)).filter((r) => { const i = REPETIDAS.findIndex((x) => x.test(r)); return i < 0 || (!una.has(i) && una.add(i)); });
const nav = await (cual === "firefox" ? firefox : chromium).launch(cual === "firefox" ? {} : { channel: "chrome" }), hallazgos = []; let hechas = 0;
console.log(`${rutas.length} páginas en ${cual}`);
async function pagina(ruta) {
    for (const [dedo, tamanos] of [[true, TOQUE], [false, MOUSE]]) {
        const c = await nav.newContext({ viewport: { width: tamanos[0][0], height: tamanos[0][1] }, reducedMotion: "reduce", serviceWorkers: "block", ...(dedo && { hasTouch: true, ...(cual === "chromium" && { isMobile: true, deviceScaleFactor: 2 }) }) }), p = await c.newPage(), errores = [];
        p.on("pageerror", (e) => errores.push(e.message.slice(0, 160))); p.on("console", (m) => { if (m.type() === "error" && !/favicon|analytics|cloudflareinsights|WebGL|GPU/i.test(m.text() + m.location().url)) errores.push(m.text().slice(0, 160)); });
        try {
            await p.goto(base + ruta, { waitUntil: "load", timeout: 30_000 }); await p.waitForTimeout(400); if (process.env.ENSAYO) await p.evaluate(estropear);
            for (const [w, h] of tamanos) {
                await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(160); const mal = await p.evaluate(mirar, dedo);
                for (const [que, donde, detalle] of mal) hallazgos.push({ ruta, w, h, que, donde, detalle });
                if (mal.length) await p.screenshot({ path: `${carpeta}/${cual}-${ruta.slice(1).replaceAll("/", "_") || "inicio"}-${w}.jpg`, type: "jpeg", quality: 60, fullPage: true }).catch(() => {});
            }
        } catch (e) { hallazgos.push({ ruta, w: tamanos[0][0], h: tamanos[0][1], que: "no cargó", donde: "", detalle: String(e.message).split("\n")[0].slice(0, 160) }); }
        for (const e of new Set(errores)) hallazgos.push({ ruta, w: tamanos[0][0], h: tamanos[0][1], que: "error de consola", donde: "", detalle: e });
        await c.close();
    }
    if (++hechas % 25 === 0) console.log(`${hechas} de ${rutas.length}`);
}
const cola = [...rutas]; await Promise.all(Array.from({ length: 3 }, async () => { for (let r = cola.shift(); r; r = cola.shift()) await pagina(r); })); await nav.close();
writeFileSync(`${carpeta}/hallazgos-${cual}.json`, JSON.stringify(hallazgos, null, 1));

// Lo mismo en el mismo lugar se dice una vez, con las páginas y los anchos donde pasa.
const juntos = new Map(); for (const x of hallazgos) { const k = `${x.que} | ${x.donde}`, v = juntos.get(k) ?? { rutas: new Set(), anchos: new Set(), detalle: x.detalle }; v.rutas.add(x.ruta); v.anchos.add(x.w); juntos.set(k, v); }
for (const [k, v] of [...juntos].sort((a, b) => b[1].rutas.size - a[1].rutas.size)) console.log(`${k} | ${v.detalle} | ${[...v.anchos].sort((a, b) => a - b).join(", ")} | ${v.rutas.size > 3 ? `${v.rutas.size} páginas, p. ej. ${[...v.rutas][0]}` : [...v.rutas].join(" ")}`);
console.log(`${hallazgos.length} hallazgos, ${juntos.size} distintos`);
