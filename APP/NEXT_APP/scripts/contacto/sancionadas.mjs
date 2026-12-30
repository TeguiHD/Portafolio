// Billeteras de la lista de sanciones de la OFAC (Tesoro de Estados Unidos, dominio público) → public/datos/billeteras-ofac.json
// Uso: node scripts/contacto/sancionadas.mjs [sdn.xml ya bajado]. Sin archivo, baja la lista oficial.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const URL_LISTA = "https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN.XML", ruta = process.argv[2];
const t = ruta ? readFileSync(ruta, "utf8") : await (await fetch(URL_LISTA)).text(), f = /<Publish_Date>(\d\d)\/(\d\d)\/(\d{4})</.exec(t), dirs = new Set();
for (const m of t.matchAll(/<idType>Digital Currency Address - [^<]+<\/idType>\s*<idNumber>([^<]+)<\/idNumber>/g)) dirs.add(m[1].trim());
if (!f || dirs.size < 900) throw new Error(`La lista vino rara: ${dirs.size} direcciones, fecha ${f?.[0]}`);
mkdirSync("public/datos", { recursive: true });
writeFileSync("public/datos/billeteras-ofac.json", JSON.stringify({ fecha: `${f[3]}-${f[1]}-${f[2]}`, dirs: [...dirs].sort() }));
console.log(`${dirs.size} direcciones, lista del ${f[3]}-${f[1]}-${f[2]}`);
