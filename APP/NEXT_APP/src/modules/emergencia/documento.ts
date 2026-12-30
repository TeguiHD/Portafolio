import "server-only";
import { AVISOS, MANDA, ORDENES, TELEFONOS, type Orden } from "./ordenes";
import { ELECCIONES, SITUACIONES, type Eleccion } from "./situaciones";
import { ESTILO } from "./estilo";
import version from "./version.json";

/**
 * /emergencia, entera: un HTML que se basta solo. No usa el armazón del sitio porque aquí manda que la orden se lea en la peor red posible;
 * sin JavaScript y sin conexión dice lo mismo: cada caso es una sección que se abre con su ancla (`:target`), y sus pasos salen uno bajo el otro.
 * El programa (cliente/) los pasa de a uno por pantalla y agrega dónde está la persona. Los dibujos acompañan: si no bajan, el texto ya dijo todo.
 */
export const RUTA_EMERGENCIA = "/emergencia", TITULO = "Emergencia: qué hacer ahora", DESCRIPCION = "Toca lo que está pasando y mira qué hacer, paso a paso y con dibujos: temblor, tsunami, incendio, aluvión, gas, humo o alguien herido. Funciona sin internet.";
const e = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const fecha = (iso: string) => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
export const PROGRAMA = `/emergencia/cerca.js?v=${version.programa}`;

const foto = (n: string, luego = true) => `<img src="/emergencia/escenas/${n}.webp?v=${version.escenas}" alt="" width="480" height="420"${luego ? ' loading="lazy"' : ""} decoding="async">`;
const llamar = (l: readonly string[] | undefined) => (l ? `<div class="fila llamados">${l.map((n) => { const t = TELEFONOS.find((x) => x.n === n)!; return `<a class="boton llamar" href="tel:${n}">${l.length > 1 ? "" : "Llamar al "}${n} <span>${e(t.quien)}</span></a>`; }).join("")}</div>` : "");
const vuelve = '<p class="vuelve"><a href="#inicio">Volver</a></p>';
/** Los pasos de una orden, en el orden de sus dibujos: la orden, los puntos y el último recurso. */
export const pasosDe = (o: Orden) => [{ t: o.orden }, ...o.puntos, ...(o.ultimo ? [{ t: o.ultimo }] : [])] as Orden["puntos"];
function guia(o: Orden) {
    return `<section class="guia" id="${o.id}" aria-labelledby="t-${o.id}">${vuelve}<h2 id="t-${o.id}">${e(o.si)}</h2>
<ol class="pasos">${pasosDe(o).map((p, i) => `<li${p.no ? ' class="no"' : ""}><div class="foto">${foto(`${o.id}-${i}`)}</div><p>${p.no ? '<span class="voz">Esto no: </span>' : ""}${e(p.t)}</p>${p.va ? `<a class="boton" href="#${p.va.a}">${e(p.va.t)}</a>` : ""}</li>`).join("")}</ol>
${llamar(o.llama)}${o.ademas ? `<p><a href="${o.ademas.a}">${e(o.ademas.t)}</a></p>` : ""}<p class="fuente"><a href="${o.fuente.url}">${e(o.fuente.n)}</a>, leída el ${fecha(o.leida)}</p></section>`;
}
const elige = (x: Eleccion) => `<section class="guia" id="${x.id}" aria-labelledby="t-${x.id}">${vuelve}<h2 id="t-${x.id}">${e(x.t)}</h2>${x.dice ? `<p>${e(x.dice)}</p>` : ""}${llamar(x.llama ? [x.llama] : undefined)}<ul class="tel">${x.ve.map(([t, a]) => `<li><a href="${a}"><span>${e(t)}</span></a></li>`).join("")}</ul></section>`;
const telefono = (t: (typeof TELEFONOS)[number]) => `<li><a href="tel:${t.n}"><b>${t.n}</b><span>${e(t.quien)}${t.que ? ` <span>${e(t.que)}</span>` : ""}</span></a></li>`;

export function documento({ nonce, sitio, tarjeta }: { nonce: string; sitio: string; tarjeta: string }): string {
    const url = `${sitio}${RUTA_EMERGENCIA}`;
    return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${e(TITULO)} | devnico.cl</title><meta name="description" content="${e(DESCRIPCION)}"><link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="devnico"><meta property="og:locale" content="es_CL"><meta property="og:url" content="${url}"><meta property="og:title" content="${e(TITULO)}"><meta property="og:description" content="${e(DESCRIPCION)}"><meta property="og:image" content="${tarjeta}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:type" content="image/jpeg"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${e(TITULO)}"><meta name="twitter:description" content="${e(DESCRIPCION)}"><meta name="twitter:image" content="${tarjeta}">
<meta name="theme-color" content="#e4edef" media="(prefers-color-scheme:light)"><meta name="theme-color" content="#0f1a31" media="(prefers-color-scheme:dark)"><link rel="icon" href="/icon-192.png?v=5"><link rel="manifest" href="/manifest.json">
<style>${ESTILO}</style>
<script nonce="${nonce}">try{const t=localStorage.getItem("tema");if(t)document.documentElement.dataset.tema=t}catch{}</script>
<script nonce="${nonce}" type="module" src="${PROGRAMA}"></script></head>
<body><header class="cab"><a href="/">devnico.cl</a></header>
<main><div class="inicio" id="inicio"><h1>Emergencia: ¿qué pasa?</h1>
<nav class="que" aria-label="Qué está pasando">${SITUACIONES.map((x) => `<a href="${x.a}">${foto(x.foto, false)}<span>${e(x.t)}</span></a>`).join("")}</nav>
<p class="manda">${e(MANDA)}</p>
<div class="abajo"><section aria-labelledby="donde"><h2 id="donde">Cerca de ti</h2>
<div id="cerca"><p>Los planos oficiales de tsunami están en <a href="https://geoportal.cl/geoportal/catalog/35413/amenaza-por-tsunami">el Geoportal de Chile</a> y en tu municipalidad.</p></div></section>
<section aria-label="Teléfonos y avisos"><h2 id="telefonos">Teléfonos</h2><ul class="tel">${TELEFONOS.map(telefono).join("")}</ul>
<h2>¿Hay una alerta?</h2><p>Esta página no lo sabe: se informa en los sitios de abajo. Sin luz, los mensajes pueden no llegar. Si ves fuego, brasas o humo denso, no los esperes.</p><ul class="tel">${AVISOS.map((a) => `<li><a href="${a.url}"><span>${e(a.n)} <span>${e(a.que)}</span></span></a></li>`).join("")}</ul>
<h2 id="kit">Antes de que pase</h2><ul class="tel"><li><a href="/emergencia/kit"><span>Arma tu kit <span>cuánta agua y qué falta en tu casa</span></span></a></li><li><a href="/manual"><span>Guarda el manual <span>qué hacer sin luz ni señal</span></span></a></li></ul></section></div></div>
${ORDENES.map(guia).join("\n")}
${ELECCIONES.map(elige).join("\n")}
</main><footer class="pie"><p>Las órdenes son de SENAPRED y de la SEC. Esta página no es oficial.</p><p><a href="/mapa">Qué está pasando en Chile</a></p></footer>
<nav class="llama" aria-label="Llamar">${TELEFONOS.slice(0, 3).map((t) => `<a href="tel:${t.n}"><b>${t.n}</b>${e(t.quien)}</a>`).join("")}</nav></body></html>`;
}
