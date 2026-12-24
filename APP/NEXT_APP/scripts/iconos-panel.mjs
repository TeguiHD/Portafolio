#!/usr/bin/env node
/**
 * Los íconos de la app del panel (public/panel/): la misma «n» del sitio con la teja y el acento en ámbar, para no confundir las
 * dos apps en la pantalla del teléfono. Node ≥ 23.6 (importa TypeScript directo). Se corre a mano: node scripts/iconos-panel.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { atajoSvg, marcaSvg } from "../src/components/brand/marca.ts";

const TINTES = { "#15574f": "#8a5410", "#0c1b20": "#22170a", "#07080c": "#0d0905", "#0b3a5a": "#5a2d0b", "#5eead4": "#ffc65c" };
const ambar = (svg) => Object.entries(TINTES).reduce((s, [de, a]) => s.replaceAll(de, a), svg);
const png = (svg, lado) => sharp(Buffer.from(ambar(svg)), { density: Math.ceil((72 * lado) / 64) }).resize(lado, lado).png({ palette: lado < 512, compressionLevel: 9, effort: 10 }).toBuffer();
const PUNTO = (x, y) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#5eead4" stroke="none"/>`;
const ATAJOS = {
    visitas: `<path d="M3.5 18.5 9 12l4 3.5 7-9"/>${PUNTO(20, 6.5)}`,
    servidor: `<rect x="3.5" y="4" width="17" height="6.5" rx="1.8"/><rect x="3.5" y="13.5" width="17" height="6.5" rx="1.8"/>${PUNTO(7.5, 7.25)}${PUNTO(7.5, 16.75)}`,
    mensajes: `<rect x="3" y="5.5" width="18" height="13" rx="2.2"/><path d="m3.8 7.5 8.2 6 8.2-6"/>${PUNTO(20.4, 5.6)}`,
    movimiento: `<path d="M4 8.5h13.5M14 5l3.5 3.5L14 12M20 15.5H6.5M10 12l-3.5 3.5L10 19"/>`,
};
const salida = fileURLToPath(new URL("../public/panel/", import.meta.url));
await mkdir(salida, { recursive: true });
const lista = [["icon-192.png", "app", 192], ["icon-512.png", "app", 512], ["icon-maskable-512.png", "maskable", 512], ["apple-icon.png", "sangre", 180]].map(([n, v, l]) => [n, marcaSvg(v), l]);
for (const [n, d] of Object.entries(ATAJOS)) lista.push([`atajo-${n}-96.png`, atajoSvg(d), 96]);
for (const [n, s, l] of lista) await writeFile(`${salida}${n}`, await png(s, l));
console.log(`${lista.length} íconos en public/panel/`);
