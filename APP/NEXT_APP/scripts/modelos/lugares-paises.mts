// A qué país pertenece cada uno de los 100.000 lugares de «¿Dónde es esta foto?»: dos letras por lugar, o dos espacios si queda en el mar.
// uso: node_modules/.bin/tsx scripts/modelos/lugares-paises.mts <carpeta con lugares.bin>   Deja paises.txt en la misma carpeta.
import { readFileSync, writeFileSync } from "node:fs";
import { paisDe } from "../../src/modules/mapa/pais/paises";

const dir = process.argv[2]!, b = readFileSync(`${dir}/lugares.bin`), p = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
let sale = "", mar = 0;
for (let i = 0; i < p.length; i += 2) { const x = paisDe(p[i]!, p[i + 1]!, 25); if (!x) mar++; sale += x || "  "; }
writeFileSync(`${dir}/paises.txt`, sale); console.log(sale.length / 2, "lugares,", mar, "en el mar,", new Set(sale.match(/../g)).size, "países");
