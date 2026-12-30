import "server-only";
import { AVISOS, MANDA, ORDENES, REVISADO, TELEFONOS } from "./ordenes";
import { ESTILO } from "./estilo";
import version from "./version.json";

/**
 * /emergencia, entera: un HTML que se basta solo. No usa el armazón del sitio porque aquí manda que la orden se lea en la peor red posible;
 * sin JavaScript y sin conexión dice lo mismo. El programa (cliente/) solo agrega dónde está la persona.
 */
export const RUTA_EMERGENCIA = "/emergencia", TITULO = "Emergencia: qué hacer ahora", DESCRIPCION = "Tsunami, incendio, aluvión, volcán y humo: la orden de SENAPRED en una línea, los teléfonos y si estás en el área de evacuación. Funciona sin internet.";
const e = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const fecha = (iso: string) => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
export const PROGRAMA = `/emergencia/cerca.js?v=${version.programa}`;

const orden = (o: (typeof ORDENES)[number]) => `<details id="${o.id}" name="que-hacer"><summary><span>${e(o.si)}</span><b>${e(o.orden)}</b></summary><ul>${o.puntos.map((p) => `<li${p.no ? ' class="no"' : ""}>${e(p.t)}</li>`).join("")}</ul>${o.ultimo ? `<p><strong>${e(o.ultimo)}</strong></p>` : ""}<p class="fuente"><a href="${o.fuente.url}">${e(o.fuente.n)}</a></p></details>`;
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
<main><h1>Emergencia</h1><p>${e(MANDA)}</p>
<section aria-label="Qué hacer">${ORDENES.map(orden).join("")}</section>
<h2 id="telefonos">Teléfonos</h2><ul class="tel">${TELEFONOS.map(telefono).join("")}</ul>
<h2 id="donde">Dónde estás</h2>
<p>Para decirlo por teléfono y saber si estás en el área de evacuación por tsunami.</p>
<div id="cerca"><p>Los planos oficiales de tsunami están en <a href="https://geoportal.cl/geoportal/catalog/35413/amenaza-por-tsunami">el Geoportal de Chile</a> y en tu municipalidad.</p></div>
<h2>¿Hay una alerta?</h2><p>Esta página no lo sabe: se informa en los sitios de abajo. Sin luz, los mensajes pueden no llegar. Si ves fuego, brasas o humo denso, no los esperes.</p><ul class="tel">${AVISOS.map((a) => `<li><a href="${a.url}"><span>${e(a.n)} <span>${e(a.que)}</span></span></a></li>`).join("")}</ul>
<h2 id="kit">Antes de que pase</h2><ul class="tel"><li><a href="/emergencia/kit"><span>Arma tu kit <span>cuánta agua y qué falta en tu casa</span></span></a></li><li><a href="/manual"><span>Guarda el manual <span>qué hacer sin luz ni señal</span></span></a></li></ul>
</main><footer class="pie"><p>Las órdenes son de SENAPRED, leídas en su sitio el ${fecha(REVISADO)}. Esta página no es oficial.</p><p><a href="/mapa">Qué está pasando en Chile</a></p></footer>
<nav class="llama" aria-label="Llamar">${TELEFONOS.slice(0, 3).map((t) => `<a href="tel:${t.n}"><b>${t.n}</b>${e(t.quien)}</a>`).join("")}</nav></body></html>`;
}
