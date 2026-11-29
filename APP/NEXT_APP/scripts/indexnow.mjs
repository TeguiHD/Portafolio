#!/usr/bin/env node
/**
 * Avisa a los buscadores que usan IndexNow (Bing, Yandex, Seznam, Naver…; Copilot y ChatGPT leen el índice de Bing) de
 * todas las páginas del sitemap publicado. La clave es pública por diseño: vive en public/<clave>.txt.
 * Uso, tras desplegar: node scripts/indexnow.mjs   (SITIO=https://otro.dominio para probar contra otro host)
 */
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const SITIO = process.env.SITIO ?? "https://nicoholas.dev";
const publico = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
const clave = readdirSync(publico).map((f) => f.match(/^([0-9a-f]{32})\.txt$/)?.[1]).find(Boolean);
if (!clave) throw new Error("falta public/<clave>.txt");

const comprobacion = await fetch(`${SITIO}/${clave}.txt`);
if (!comprobacion.ok || (await comprobacion.text()).trim() !== clave) throw new Error(`${SITIO}/${clave}.txt no está publicado`);

const mapa = await (await fetch(`${SITIO}/sitemap.xml`)).text();
const urls = [...mapa.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim()).filter((u) => u.startsWith(SITIO));
if (!urls.length) throw new Error("el sitemap no trajo direcciones");

const r = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(SITIO).host, key: clave, keyLocation: `${SITIO}/${clave}.txt`, urlList: urls.slice(0, 10000) }),
});
console.log(`IndexNow: ${urls.length} direcciones → ${r.status} ${r.statusText}`);
if (r.status >= 400) process.exit(1);
