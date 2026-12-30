/**
 * Dibuja el eclipse para la tarjeta que se ve al compartir y para el Laboratorio: cómo pasa la Luna vista desde Futaleufú, cada 36 minutos, con el anillo al medio.
 *
 *   node scripts/eclipse/lamina.mts
 */
import { mkdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { enLugar, FEBRERO, vistaEn } from "../../src/modules/eclipse/cuenta.ts";

const sharp = createRequire(import.meta.url)("sharp") as typeof import("sharp").default, sale = (r: string) => new URL(`../../${r}`, import.meta.url).pathname;
const LUGAR = { la: -43.185, lo: -71.867 }, e = enLugar(FEBRERO, LUGAR)!, medio = (e.centro!.desde + e.centro!.hasta) / 2, n = (x: number) => +x.toFixed(2);
const W = 1020, H = 650, PASO = 36 * 60_000;
const sol = (k: number) => {
    const v = vistaEn(FEBRERO, LUGAR, medio + k * PASO), r = k ? 62 : 152, x = W / 2 + Math.sign(k) * (90 + Math.abs(k) * 158), y = H / 2 + k * k * 12 - k * 34;
    return `<g transform="translate(${n(k ? x : W / 2)} ${n(k ? y : H / 2)})"><circle r="${r}" fill="url(#o)"/><circle cx="${n(v.dx * r)}" cy="${n(v.dy * r)}" r="${n(v.luna * r)}" fill="#05060a"/></g>`;
};
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><radialGradient id="o"><stop offset="0" stop-color="#ffe1a0"/><stop offset=".55" stop-color="#ffc65c"/><stop offset=".85" stop-color="#ff9f33"/><stop offset="1" stop-color="#e8761c"/></radialGradient></defs><rect width="${W}" height="${H}" fill="#05060a"/>${[-2, -1, 0, 1, 2].map(sol).join("")}</svg>`;
mkdirSync(sale("public/eclipse/"), { recursive: true });
await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(sale("scripts/assets/tarjetas/eclipse.png"));
await sharp(Buffer.from(svg), { density: 144 }).resize(640, 427, { fit: "cover" }).avif({ quality: 62 }).toFile(sale("public/eclipse/portada-640.avif"));
for (const f of ["scripts/assets/tarjetas/eclipse.png", "public/eclipse/portada-640.avif"]) console.log(f, statSync(sale(f)).size);
