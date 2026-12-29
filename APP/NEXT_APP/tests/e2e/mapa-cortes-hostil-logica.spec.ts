import assert from "node:assert/strict"; import { test } from "@playwright/test"; import { gzipSync } from "node:zlib";
import { deMs, diaMes, enlace, enZona, iso, linea, lugar, numero, rfc822, texto } from "../../src/modules/mapa/cortes/limpia"; import { FUENTES, trae } from "../../src/modules/mapa/cortes/fuentes"; import { FallaDeFuente, pedir, pedirCon, type Pedir } from "../../src/modules/mapa/cortes/red"; import { xml } from "../../src/modules/mapa/cortes/xml"; import { horas, muestra } from "./mapa-cortes-ayuda";

const MALO = "<img src=x onerror=alert(1)><script>robar()</script>\u202Eatser\u0000 javascript:alert(1) &lt;b&gt;&#60;i&#62; ";
test("texto: sin etiquetas, sin controles, con tope", () => {
    assert.equal(texto("<b>Corte</b> en&nbsp;ruta&#32;5"), "Corte en ruta 5"); for (const x of [MALO, MALO.repeat(50), "<scr<script>ipt>x</scr</script>ipt>", "&amp;lt;script&amp;gt;", "<svg/onload=x", "a<b y c>d"]) { const t = texto(x, 160); assert.doesNotMatch(t, /[<>\u0000\u202e]/); assert.ok(t.length <= 161); }
    assert.equal(texto(null), ""); assert.equal(texto({ toString: () => "<b>" }), ""); assert.ok(texto("x".repeat(5e6), 50).length <= 51); assert.equal(texto("🌋".repeat(200), 51).includes("\uFFFD"), false);
    const t0 = performance.now(); texto("<".repeat(2e6)); texto("&".repeat(2e6)); texto("<a ".repeat(1e6)); assert.ok(performance.now() - t0 < 500, "no se cuelga");
});
test("números, coordenadas y líneas", () => {
    for (const x of ["", " ", "12abc", "0x10", "1e5", null, undefined, {}, NaN, Infinity, true]) assert.equal(numero(x), null); assert.equal(numero("-33,45"), -33.45);
    const caja = [-76, -56, -66, -17] as const; assert.equal(lugar(0, 0, caja), null); assert.equal(lugar(-33.4, -70.6, caja), null, "al revés"); assert.equal(lugar("999", "-33", caja), null); assert.deepEqual(lugar("-70.6", "-33.4", caja), [-70.6, -33.4]);
    assert.equal(linea([[-70, -33], [0, 0]], caja), null, "una línea con un punto malo no sirve"); assert.equal(linea(Array(30_000).fill([-70, -33]), caja), null); assert.ok(linea(Array.from({ length: 5000 }, (_, i) => [-70 - i / 1e4, -33] as const), caja)!.length <= 200);
});
test("fechas: imposible o sin huso no se adivina", () => {
    for (const x of ["2026-02-30T10:00:00Z", "2026-13-01", "31/12/2026", "ayer", "2026-12-28T25:00:00Z", "9".repeat(400), 5, null]) assert.equal(iso(x), null); assert.equal(iso("2026-12-28T10:00:00"), null); assert.equal(iso("2026-12-28T10:00:00-03:00"), iso("2026-12-28T13:00:00Z"));
    assert.equal(iso("2026-12-28T10:00", "America/Santiago"), iso("2026-12-28T13:00:00Z")); assert.equal(iso("2026-07-28T10:00", "America/Santiago"), iso("2026-07-28T14:00:00Z")); assert.equal(diaMes("28/12/2026 14:00 h", "America/Santiago"), iso("2026-12-28T17:00:00Z")); assert.equal(diaMes("31/02/2026", "UTC"), null);
    assert.equal(rfc822("Mon, 28 Dec 2026 20:24:00 -0300"), iso("2026-12-28T23:24:00Z")); assert.equal(rfc822("Mon, 28 Dec 2026 20:24:00 EST"), null); assert.equal(deMs(-1), null); assert.equal(deMs(1e18), null); assert.equal(enZona(2026, 12, 32, 0, 0, "UTC"), null);
});
test("enlaces: solo https y de la lista", () => {
    const h = ["mop.gob.cl"]; assert.equal(enlace("https://www.mop.gob.cl/a?b=1", h), "https://www.mop.gob.cl/a?b=1");
    for (const x of ["http://www.mop.gob.cl/", "javascript:alert(1)", "https://mop.gob.cl.malo.com/", "https://malomop.gob.cl/", "https://u:c@mop.gob.cl/", "https://mop.gob.cl:8443/", "//mop.gob.cl/", "data:text/html,x", "https://mop.gob.cl/" + "a".repeat(700), 5]) assert.equal(enlace(x, h), null, String(x).slice(0, 40));
});
test("XML: sin definiciones propias, sin bombas, sin quedar a medias", () => {
    for (const x of ["<!DOCTYPE a [<!ENTITY x SYSTEM \"file:///etc/passwd\">]><a>&x;</a>", "<a>", "<a><b></a></b>", "<a/><b/>", "hola", "", "<a x=\"", "<!-- ", "<a>".repeat(200) + "</a>".repeat(200)]) assert.throws(() => xml(x), x.slice(0, 40)); assert.throws(() => xml(`<a>${"<b/>".repeat(1000)}</a>`, { nodos: 500 })); assert.equal(xml("<a t=\"1 > 0\">x &amp; <![CDATA[<y>]]></a>").t, "x & <y>");
});
for (const f of FUENTES) { const s = muestra(f.id); if (s) test(`${f.id}: ensuciar cada texto de la muestra no deja pasar nada`, () => {
    // Se mete la porquería dentro de cada valor de texto largo, sin romper el formato.
    const json = /^\s*[[{]/.test(s), sucio = json ? JSON.stringify(JSON.parse(s, (_, v) => typeof v === "string" && v.length > 25 && !/^\d{4}-|^https?:|^\[?\[/.test(v) ? v + MALO : v)) : s.startsWith("\"") ? s.split("\n").map((l, i) => i < 2 ? l : l.replaceAll(/([A-Za-záéíóú]{4,})(",)/g, "$1<img src=x onerror=alert(1)>\u202E$2")).join("\n") : s.replace(/>([^<>]{25,})</g, (_, v: string) => /^\d{4}-|^https?:|^[\d. -]+$/.test(v) ? `>${v}<` : `>${v}&lt;img src=x onerror=alert(1)&gt;\u202E<`);
    if (f.id !== "be-vl") assert.ok(sucio !== s, "no se ensució nada"); /* Flandes no manda textos libres. */ const r = f.lee(sucio, { ahora: horas[f.id]! }); for (const c of r.cortes) { assert.doesNotMatch(JSON.stringify(c), /[<>\u202e]|\\u0000/); assert.ok(c.enlace === null || /^https:\/\//.test(c.enlace)); assert.ok(c.detalle.length <= 261); }
}); }

// — Red —
const conRed = (r: (u: string) => Response, hace: (pedir: Pedir) => Promise<unknown>) => hace(pedirCon(async (u) => r(String(u))));
const P = { url: "https://datos.ejemplo.org/x", hosts: ["datos.ejemplo.org"], maxBytes: 1000 };
test("red: destinos, tope, compresión y desvíos", async () => {
    for (const url of ["http://datos.ejemplo.org/x", "https://otro.org/x", "https://datos.ejemplo.org:81/x", "https://a:b@datos.ejemplo.org/x"]) await assert.rejects(pedir({ ...P, url }), FallaDeFuente);
    await assert.rejects(conRed(() => new Response("x".repeat(1001)), (pedir) => pedir(P)), /demasiado grande/); await assert.rejects(conRed(() => new Response(gzipSync("0".repeat(1e6))), (pedir) => pedir({ ...P, maxBytes: 5000 })), /comprimido/); assert.equal(await conRed(() => new Response(gzipSync("hola")), (pedir) => pedir(P)), "hola");
    await assert.rejects(conRed(() => new Response("no", { status: 503 }), (pedir) => pedir(P)), /respuesta 503/); await assert.rejects(conRed(() => new Response(null, { status: 302, headers: { location: "http://169.254.169.254/" } }), (pedir) => pedir(P)), FallaDeFuente); await assert.rejects(conRed(() => new Response(null, { status: 302, headers: { location: "/x" } }), (pedir) => pedir(P)), /respuesta 302/);
    assert.equal(await conRed(u => u.endsWith("/x") ? new Response(null, { status: 302, headers: { location: "/y" } }) : new Response("bien"), (pedir) => pedir(P)), "bien"); assert.equal(await conRed(() => new Response(new Uint8Array([0xf1]), { headers: { "content-type": "text/xml; charset=ISO-8859-1" } }), (pedir) => pedir(P)), "ñ");
});
test("red: el plazo se cumple", async () => { const lenta = pedirCon((_, o) => new Promise((_r, no) => o.signal.addEventListener("abort", () => no(o.signal.reason)))), vivo = setTimeout(() => { }, 2000); try { await assert.rejects(lenta({ ...P, plazo: 50 }), /sin respuesta en 50 ms/); } finally { clearTimeout(vivo); } });
test("una falla de la fuente llega como falla", async () => { await assert.rejects(trae(FUENTES[0]!, { ahora: 0 }, async () => "<html>mantención</html>")); });
