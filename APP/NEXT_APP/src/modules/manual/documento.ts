import "server-only";
import version from "../emergencia/version.json";
import { TELEFONOS } from "../emergencia/ordenes";
import { indizar } from "./buscar";
import { apartes } from "./decires";
import { ESTILO } from "./estilo";
import { CON_TIEMPO, FICHAS, URGENTES } from "./fichas";
import { leeDe, LICENCIAS, OFICIALES, type Oficial } from "./oficial";
import { NUDOS, type IdNudo } from "./nudos/datos";
import { caja, dibujar } from "./nudos/dibujo";
import { ENTRADAS, PARA_APRENDER, type Dibujo, type Ficha, type Linea } from "./tipos";

/**
 * El manual, entero en HTML que se basta solo, como /emergencia: se lee sin JavaScript y sin red. El programa (cliente/manual.ts) agrega el buscador,
 * deja las fichas guardadas en el equipo y avisa cuando una venció.
 */
export const RUTA_MANUAL = "/manual", TITULO = "Manual: qué hacer sin luz, señal ni ayuda", DESCRIPCION = "Fichas cortas para una emergencia en Chile: qué hacer paso a paso, a quién llamar y qué no hacer, cada una con sus fuentes. Funciona sin internet.";
export const rutaFicha = (id: string) => `${RUTA_MANUAL}/${id}`;
const PROGRAMA = `/emergencia/manual.js?v=${version.manual}`, PESOS = `/emergencia/pesos.json?v=${version.pesos}`, MUEVE = `/emergencia/nudos.js?v=${version.nudos}`;
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const dia = (iso: string) => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
export const idCaso = (si: string) => si.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "");

/** Los números se tocan para llamar y lo que nombra otra ficha lleva a ella. Solo números que atienden una emergencia: «1.500 metros» no es un teléfono. */
const TEL = /\+56(?: \d+)+|600 \d{3} \d{4}|800 \d{3} \d{3}|\*4141|(?<![\d.,])1(?:3[0-479]|4[79]|455)(?![\d.,]*\d)/g;
function vivo(t: string, f?: Ficha): string {
    let s = esc(t).replace(TEL, (n) => `<a href="tel:${n.replace(/ /g, "").replace("*", "%2A")}">${n}</a>`);
    s = s.replace(/«([^»]+)»/g, (todo, nombre: string) => {
        const otra = FICHAS.find((x) => esc(x.titulo) === nombre && x.id !== f?.id), caso = f?.casos.find((c) => esc(c.si).toLowerCase() === nombre.toLowerCase() || esc(c.si).toLowerCase().startsWith(`${nombre.toLowerCase()},`));
        return otra ? `<a class="ficha" href="${rutaFicha(otra.id)}">${nombre}</a>` : caso ? `<a class="ficha" href="#${idCaso(caso.si)}">${nombre}</a>` : todo;
    });
    const rcp = f?.id !== "no-respira" && FICHAS.some((x) => x.id === "no-respira");
    return rcp ? s.replace(/comprime(?:, | )?[^.:;]*pecho/, (x) => `<a class="ficha" href="${rutaFicha("no-respira")}">${x}</a>`) : s;
}
/** El dibujo va dentro del HTML: se ve sin JavaScript, sin red y al imprimir. No se lee en voz alta porque la línea ya dice lo mismo. */
function nudo(d: Dibujo): string {
    const [id, i] = d.split("/") as [IdNudo, string], n = NUDOS[id], [, , w, h] = n.caja;
    return `<span class="nudo" data-nudo="${d}"><svg viewBox="${caja(n)}" width="${Math.round(w * n.px)}" height="${Math.round(h * n.px)}" aria-hidden="true">${dibujar(n, n.pasos[Number(i)]!)}</svg></span>`;
}
const fila = (html: string, d?: Dibujo) => (d ? `<li class="con"><div>${html}</div>${nudo(d)}</li>` : `<li>${html}</li>`);
const puntos = (l: readonly Linea[], f: Ficha, clase = "") => `<ul class="puntos${clase}">${l.map((x) => fila(vivo(x.t, f), x.dibujo)).join("")}</ul>`;
const parte = (titulo: string, l: readonly Linea[], f: Ficha, clase = "") => (l.length ? `<h2>${titulo}</h2>${puntos(l, f, clase)}` : "");
const CERTEZA = { coinciden: "Las guías coinciden.", difieren: "Las guías no dicen todas lo mismo.", una: "Hay una sola fuente." } as const;

/** Qué parte de la ficha sale de cada fuente: así los pasos quedan limpios y todo se puede comprobar. */
function respalda(f: Ficha, n: number): string {
    const l: string[] = [], pasos = f.pasos.flatMap((p, i) => (p.f.includes(n) ? [String(i + 1)] : [])), en = (t: string, x: readonly Linea[]) => { if (x.some((y) => y.f.includes(n))) l.push(t); };
    en("lo urgente", f.urgencia); if (pasos.length) l.push(pasos.length === 1 ? `el paso ${pasos[0]}` : `los pasos ${pasos.slice(0, -1).join(", ")} y ${pasos.at(-1)}`);
    en("los casos", f.casos.flatMap((c) => c.puntos)); en("lo que no se hace", f.no); en("el resto", [...f.sin_esto, ...f.despues, ...f.saber]);
    return l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l.at(-1)}` : (l[0] ?? "");
}
const fuentes = (f: Ficha) => `<details class="mas" id="fuentes"><summary>De dónde sale</summary><p>${CERTEZA[f.certeza]}${f.certeza === "coinciden" ? "" : ` ${esc(f.certeza_nota)}`} Revisada el ${dia(f.revisada)}; vence el ${dia(f.vence)}.</p><ul class="citas">${f.fuentes.map((x) => { const r = respalda(f, x.n); return `<li><a href="${esc(x.url)}">${esc(x.quien)}: ${esc(x.titulo)}</a> <span>${esc([x.donde, x.fecha].filter(Boolean).join(". "))}.${r ? ` Para ${r}.` : ""}</span></li>`; }).join("")}</ul></details>`;

const cuerpo = (f: Ficha, h = "h1") => `<${h}>${esc(f.titulo)}</${h}>${f.borrador ? '<p class="vence">Borrador. Todavía no la lee una persona que sepa del tema: no la uses ni la compartas.</p>' : ""}
<p class="vence" data-vence="${f.vence}" hidden>Esta ficha venció el ${dia(f.vence)}. Puede haber cambiado.</p>
<ul class="urge${f.clase ? " calma" : ""}">${f.urgencia.map((x) => `<li>${vivo(x.t, f)}</li>`).join("")}</ul>
<h2>${f.clase === "aprender" ? "Pruébalo" : "Qué hacer"}</h2><ol class="pasos">${f.pasos.map((p) => fila(`<b>${vivo(p.orden, f)}</b>${p.apoyo ? `<span>${vivo(p.apoyo, f)}</span>` : ""}`, p.dibujo)).join("")}</ol>
${f.casos.length ? `<h2>Según el caso</h2><div>${f.casos.map((c) => `<details id="${idCaso(c.si)}"><summary>${esc(c.si)}</summary>${puntos(c.puntos, f)}</details>`).join("")}</div>` : ""}
${parte("No hagas esto", f.no, f, " no")}${parte("Si te falta algo", f.sin_esto, f)}${parte("Después", f.despues, f)}${parte("Para saber", f.saber, f)}
${fuentes(f)}`;

/** Una ficha revisada reemplaza al texto copiado, en la misma dirección. */
export const SOLO_OFICIAL = OFICIALES.filter((o) => !FICHAS.some((f) => f.id === o.id));
const fechada = (f: string) => (/^\d{4}-\d\d-\d\d$/.test(f) ? dia(f) : /^\d{4}-\d\d$/.test(f) ? new Intl.DateTimeFormat("es-CL", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${f}-15`)) : f || "sin fecha");
const cuerpoOficial = (o: Oficial, h = "h1") => `<${h}>${esc(o.titulo)}</${h}>
<ul class="urge">${o.llama.map((t) => `<li>${vivo(t)}</li>`).join("")}</ul>
<p class="tal">Son frases copiadas tal cual de guías oficiales. Ningún profesional de salud revisó esta selección.</p>
${o.partes.map((p) => `<h2>${esc(p.h)}</h2>${p.citas.map((c) => { const f = o.fuentes[c.de]!; return `<blockquote cite="${esc(f.url)}"><ul class="puntos">${c.t.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></blockquote><p class="dequien"><a href="${esc(f.url)}">${esc(f.quien)}</a>, ${fechada(f.fecha)}</p>`; }).join("")}`).join("")}
${o.choca.length ? `<h2>Para tener en cuenta</h2><ul class="puntos">${o.choca.map((t) => `<li>${vivo(t)}</li>`).join("")}</ul>` : ""}
<h2>Lo que estas guías no dicen</h2><ul class="puntos">${o.falta.map((t) => `<li>${vivo(t)}</li>`).join("")}</ul>
<details class="mas"><summary>De dónde sale</summary><ul class="citas">${o.fuentes.map((f) => `<li><a href="${esc(f.url)}">${esc(f.quien)}: ${esc(f.pagina)}</a> <span>${fechada(f.fecha)}. Copiado el ${dia(f.bajada)}. ${LICENCIAS[f.lic].url ? `<a href="${LICENCIAS[f.lic].url}">${LICENCIAS[f.lic].t}</a>` : LICENCIAS[f.lic].t}</span></li>`).join("")}</ul></details>`;
/** Con « | devnico.cl» no pasa de las 62 letras que muestra un buscador: si no cabe, se acorta la cola y nunca el tema. */
const tituloOficial = (o: Oficial) => [": qué dicen las guías oficiales", ": guías oficiales"].map((c) => `${o.titulo}${c}`).find((t) => t.length <= 49) ?? o.titulo;
const descripcionOficial = (o: Oficial) => `${o.titulo}: a quién llamar y lo que dicen las guías oficiales, copiado tal cual y con su fuente. Se lee sin internet.`;
export const documentoOficial = (o: Oficial, d: Datos) => hoja(d, rutaFicha(o.id), tituloOficial(o), descripcionOficial(o), `<article>${cuerpoOficial(o)}</article>`, { copia: true });
export const textosOficial = (o: Oficial) => [tituloOficial(o), descripcionOficial(o)] as const;

interface Datos { nonce: string; sitio: string; tarjeta: string }
const llama = `<nav class="llama" aria-label="Llamar">${TELEFONOS.slice(0, 3).map((t) => `<a href="tel:${t.n}"><b>${t.n}</b>${esc(t.quien)}</a>`).join("")}</nav>`;
function hoja({ nonce, sitio, tarjeta }: Datos, ruta: string, titulo: string, descripcion: string, main: string, { buscable = true, cola = "", mueve = false, aprender = false, copia = false } = {}): string {
    const url = `${sitio}${ruta}`, t = `${titulo} | devnico.cl`;
    return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(t)}</title><meta name="description" content="${esc(descripcion)}"><link rel="canonical" href="${url}">${buscable ? "" : '<meta name="robots" content="noindex">'}
<meta property="og:type" content="website"><meta property="og:site_name" content="devnico"><meta property="og:locale" content="es_CL"><meta property="og:url" content="${url}"><meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(descripcion)}"><meta property="og:image" content="${tarjeta}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(titulo)}"><meta name="twitter:description" content="${esc(descripcion)}"><meta name="twitter:image" content="${tarjeta}">
<meta name="theme-color" content="#e4edef" media="(prefers-color-scheme:light)"><meta name="theme-color" content="#0f1a31" media="(prefers-color-scheme:dark)"><link rel="icon" href="/icon-192.png?v=5"><link rel="manifest" href="/manifest.json">
<style>${ESTILO}</style>
<script nonce="${nonce}">{const r=document.documentElement;r.classList.add("js");try{const t=localStorage.getItem("tema");if(t)r.dataset.tema=t}catch{}}</script>
<script nonce="${nonce}" type="module" src="${PROGRAMA}"></script>${mueve ? `<script nonce="${nonce}" type="module" src="${MUEVE}"></script>` : ""}</head>
<body data-manual="${HUELLA}"><header class="cab"><a href="/">devnico.cl</a><a href="${ruta === RUTA_MANUAL ? "/emergencia" : RUTA_MANUAL}">${ruta === RUTA_MANUAL ? "Emergencia" : "Manual"}</a></header>
<main>${main}</main>
<footer class="pie"><p id="guardado" role="status"></p><p>${aprender ? "Resume lo que dicen sus fuentes, con el enlace a cada una." : `${copia ? "" : "Resume guías oficiales con sus fuentes a la vista. "}No reemplaza a quien atiende la emergencia ni es una página oficial.`}</p></footer>${cola}
${aprender ? "" : llama}</body></html>`;
}

/** Cambia si cambia cualquier palabra del manual o su aspecto: con eso el equipo sabe que tiene que renovar su copia. */
const HUELLA = (() => { let h = 5381; const t = JSON.stringify(FICHAS) + JSON.stringify(SOLO_OFICIAL) + ESTILO + PROGRAMA + PESOS + MUEVE; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); })();
const entrada = (href: string, titulo: string, sub = "") => `<li><a href="${href}"><b>${esc(titulo)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</a></li>`;

export function documentoManual(d: Datos): string {
    const propio = new Set(CON_TIEMPO.flatMap((f) => [f.titulo, ...f.sinonimos]).map((n) => n.toLowerCase()));
    // «Cifrado» lleva a su ficha y no a la de la radio, que también lo nombra.
    const az = FICHAS.flatMap((f) => [f.titulo, ...f.sinonimos].filter((n) => CON_TIEMPO.includes(f) || !propio.has(n.toLowerCase())).map((n): [string, Ficha] => [n[0]!.toUpperCase() + n.slice(1), f])).sort((a, b) => a[0].localeCompare(b[0], "es"));
    // Lo que queda en el equipo con una visita: también las dos páginas de emergencia que el índice enlaza.
    const rutas = [RUTA_MANUAL, ...[...FICHAS, ...SOLO_OFICIAL].map((f) => rutaFicha(f.id)), `${RUTA_MANUAL}/completo`, "/emergencia", "/emergencia/kit"];
    const main = `<h1>Manual sin internet</h1><p>Qué hacer, paso a paso, cuando la ayuda no llega o no hay señal.</p>
<search class="con-js"><form id="buscador"><label for="q">¿Qué está pasando?</label><input type="search" id="q" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="search"></form><div id="salida" aria-live="polite"></div></search>
<div id="entradas">${ENTRADAS.map((e) => { const l = e.fichas.flatMap((id) => FICHAS.find((f) => f.id === id) ?? SOLO_OFICIAL.find((o) => o.id === id) ?? []), llama = e.falta && !l.some((x) => "pasos" in x) ? `<p>${vivo(e.falta)}</p>` : ""; return !l.length && !e.ademas && llama ? `<h2 id="${e.id}">${esc(e.t)}</h2>${llama}` : l.length || e.ademas ? `<h2 id="${e.id}">${esc(e.t)}</h2>${llama}<ul class="lleva">${l.map((f) => entrada(rutaFicha(f.id), f.titulo)).join("")}${(e.ademas ?? []).map(([h, t]) => entrada(h, t)).join("")}</ul>` : ""; }).join("")}</div>
<h2 id="telefonos">Teléfonos</h2><ul class="tel">${TELEFONOS.map((t) => `<li><a href="tel:${t.n}"><b>${t.n}</b><span>${esc(t.quien)}${t.que ? ` <span>${esc(t.que)}</span>` : ""}</span></a></li>`).join("")}</ul>
${CON_TIEMPO.length ? `<h2 id="aprender">Para aprender con tiempo</h2><div>${PARA_APRENDER.map((g) => `<details><summary>${esc(g.t)}</summary><ul class="lleva">${g.fichas.flatMap((id) => FICHAS.find((f) => f.id === id) ?? []).map((f) => entrada(rutaFicha(f.id), f.titulo)).join("")}</ul></details>`).join("")}</div>` : ""}
<details class="mas"><summary>Todo, de la A a la Z</summary><ul class="az">${az.map(([n, f]) => `<li><a href="${rutaFicha(f.id)}">${esc(n)}</a></li>`).join("")}</ul></details>
<div class="fila"><a class="boton" href="${RUTA_MANUAL}/completo">Todo en una página, para imprimir</a></div>`;
    const cola = `<script type="application/json" id="indice">${JSON.stringify({ ...indizar(URGENTES), rutas, pesos: PESOS, tiempo: { ...indizar(CON_TIEMPO, true), texto: {} }, aparte: apartes(URGENTES.map((f) => f.id)).map(({ id, t, a, quien }) => ({ id, t, a, quien, lee: leeDe(id) })) }).replace(/</g, "\\u003c")}</script>`;
    return hoja(d, RUTA_MANUAL, TITULO, DESCRIPCION, main, { cola });
}
/** «Cuatro nudos que sirven: qué hacer» no dice nada: lo que se aprende va paso a paso. */
const PASO_A_PASO = new Set(["baterias", "radio", "nudos", "orientarse", "impresora-3d", "metales", "repartir", "sembrar", "compost", "guardar-cosecha"]);
const tituloFicha = (f: Ficha) => (f.clase === "aprender" ? f.titulo : `${f.titulo}: ${PASO_A_PASO.has(f.id) ? "paso a paso" : "qué hacer"}`);
export const documentoFicha = (f: Ficha, d: Datos) => hoja(d, rutaFicha(f.id), tituloFicha(f), descripcionFicha(f), `<article>${cuerpo(f)}</article>`, { buscable: !f.borrador, aprender: f.clase === "aprender", mueve: [...f.pasos, ...f.casos.flatMap((c) => c.puntos)].some((x) => x.dibujo) });
export const descripcionFicha = (f: Ficha) => { const t = f.pasos.map((p) => p.orden).join(" "); return t.length <= 160 ? t : `${t.slice(0, t.lastIndexOf(". ", 158) + 1)}`; };
export const documentoCompleto = (d: Datos) => hoja(d, `${RUTA_MANUAL}/completo`, "Manual completo, para imprimir", "Todas las fichas del manual de emergencia en una sola página, para imprimir o guardar en PDF.", `<h1>Manual completo</h1><p>${FICHAS.length} fichas y ${SOLO_OFICIAL.length} temas de salud. Para guardarlo en PDF, imprime y elige «Guardar como PDF».</p><div class="fila con-js"><button type="button" class="boton lleno" id="imprimir">Imprimir</button></div>${FICHAS.map((f) => `<article id="${f.id}">${cuerpo(f, "h2")}</article>`).join("")}${SOLO_OFICIAL.map((o) => `<article id="${o.id}">${cuerpoOficial(o, "h2")}</article>`).join("")}`, { buscable: false });
