#!/usr/bin/env node
/**
 * Arma el currículum de «Sobre mí» en PDF: una hoja, con texto que se puede seleccionar y enlaces. Los datos salen de src/lib/sobre-mi.ts.
 * Uso: node_modules/.bin/tsx scripts/curriculum.mjs [archivo de salida]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { CURRICULUM as C, STACK } from "../src/lib/sobre-mi.ts";

const letra = readFileSync(new URL("../src/fuentes/archivo-devnico.woff2", import.meta.url)).toString("base64");
const html = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const hoja = `<!doctype html><html lang="es-CL"><head><meta charset="utf-8"><title>${C.nombre}, currículum</title><style>
@font-face { font-family: Archivo; src: url(data:font/woff2;base64,${letra}) format("woff2"); font-weight: 100 900; font-stretch: 62% 125%; }
@page { size: letter; margin: 15mm 17mm 13mm; }
* { box-sizing: border-box; } body { margin: 0; font: 400 9.6pt/1.42 Archivo, sans-serif; color: #14202f; }
h1 { margin: 0; font-size: 27pt; font-weight: 700; line-height: 1.05; letter-spacing: -.015em; } h2 { margin: 0; font-size: 11pt; font-weight: 700; } h3, p, ul { margin: 0; } h3 { font-size: 10.2pt; font-weight: 650; }
a { color: inherit; text-decoration: none; } .oficio { margin-top: 3pt; font-size: 12pt; } .contacto { display: flex; flex-wrap: wrap; gap: 2pt 14pt; margin-top: 7pt; color: #46566a; } .contacto a { text-decoration: underline; text-underline-offset: 2pt; text-decoration-color: #a9b4c2; }
section { display: grid; grid-template-columns: 31mm 1fr; gap: 0 6mm; margin-top: 15pt; } section > div > * + * { margin-top: 8pt; } .cab { display: flex; justify-content: space-between; gap: 10pt; } .cab span, .en { color: #46566a; } .cab span { white-space: nowrap; }
ul { padding-left: 11pt; margin-top: 2pt; } li + li { margin-top: 1.5pt; } article { break-inside: avoid; } h3 a { text-decoration: underline; text-underline-offset: 2pt; text-decoration-color: #a9b4c2; }
</style></head><body>
<header><h1>${C.nombre}</h1><p class="oficio">${C.oficio}. ${C.donde}.</p><p class="contacto">${C.enlaces.map((e) => `<a href="${e.u}">${e.t}</a>`).join("")}</p></header>
<section><h2>Trabajo</h2><div>${C.trabajo.map((t) => `<article><div class="cab"><h3>${html(t.que)}</h3><span>${t.cuando}</span></div><p class="en">${html(t.donde)}</p>${t.l.length ? `<ul>${t.l.map((x) => `<li>${html(x)}</li>`).join("")}</ul>` : ""}</article>`).join("")}</div></section>
<section><h2>Proyectos</h2><div>${C.proyectos.map((p) => `<article><h3><a href="${p.u}">${html(p.que)}</a></h3><p>${html(p.dice)}</p></article>`).join("")}</div></section>
<section><h2>Con qué trabajo</h2><div><p>${STACK.map((s) => s.name).join(", ")}.</p></div></section>
<section><h2>Además</h2><div>${C.ademas.map((x) => `<p>${html(x)}</p>`).join("")}</div></section>
</body></html>`;
// Sin ajustar la letra a los píxeles: con el ajuste, el espacio entre letras sale disparejo en el papel.
const nav = await chromium.launch({ args: ["--font-render-hinting=none"] }), pag = await nav.newPage();
await pag.setContent(hoja, { waitUntil: "load" }); await pag.evaluate(() => document.fonts.ready);
const pdf = await pag.pdf({ preferCSSPageSize: true, tagged: true, outline: false }); await nav.close();
const salida = process.argv[2] ?? new URL(`../public${C.ruta}`, import.meta.url); writeFileSync(salida, pdf); console.log(`${pdf.length} bytes`);
