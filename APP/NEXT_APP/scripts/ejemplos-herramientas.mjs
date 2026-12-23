// Las imágenes de «Probar con un ejemplo» de las herramientas: salen de las maquetas 3D del propio sitio (public/historia y
// public/barrio), así que no traen a nadie ni licencia ajena. Uso: node scripts/ejemplos-herramientas.mjs
import sharp from "sharp";

const foto = await sharp("public/historia/5-ancha-1920.avif").flatten({ background: "#dfeaf0" }).jpeg({ quality: 92 }).toFile("public/ejemplos/reparto.jpg");
// Para quitar el fondo: una sola cosa, completa, sobre un color parejo.
const objeto = await sharp("public/barrio/mirador-dia-1500.avif").flatten({ background: "#bcd4de" }).resize(1200).jpeg({ quality: 90 }).toFile("public/ejemplos/mirador.jpg");
console.log("reparto.jpg", foto.width, foto.height, foto.size, "mirador.jpg", objeto.width, objeto.height, objeto.size);

// Para censurar: una credencial inventada. El retrato es «La joven de la perla» (Vermeer, hacia 1665, dominio público), que
// se baja de Wikimedia Commons; el nombre, el RUT, el teléfono, el correo y la dirección no son de nadie.
const RETRATO = "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/1665_Girl_with_a_Pearl_Earring.jpg/500px-1665_Girl_with_a_Pearl_Earring.jpg";
const bajado = await fetch(RETRATO, { headers: { "User-Agent": "ejemplos-herramientas/1.0" } }); if (!bajado.ok) throw new Error(`retrato: ${bajado.status}`);
const retrato = await sharp(Buffer.from(await bajado.arrayBuffer())).resize(300, 372, { fit: "cover" }).toBuffer();
const filas = [["Nombre", "Francisca Ejemplo Rojas"], ["RUT", "12.345.678-5"], ["Teléfono", "+56 9 1234 5678"], ["Correo", "francisca@ejemplo.cl"], ["Dirección", "Calle Las Flores 1234, depto 56"]];
const tarjeta = `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="900" font-family="Archivo, Arial, sans-serif"><rect width="1400" height="900" fill="#c9b79a"/><g transform="rotate(-1.2 700 450)">
<rect x="96" y="106" width="1220" height="712" rx="34" fill="#00000030"/><rect x="90" y="94" width="1220" height="712" rx="34" fill="#fdfcf8"/><path d="M90 128a34 34 0 0 1 34-34h1152a34 34 0 0 1 34 34v92H90z" fill="#1d6b5c"/>
<text x="140" y="178" font-size="50" font-weight="700" fill="#fff">Biblioteca del Barrio</text><text x="1260" y="176" font-size="30" fill="#d9efe9" text-anchor="end">Credencial de ejemplo</text>
${filas.map(([r, v], i) => `<text x="500" y="${296 + i * 104}" font-size="25" fill="#66707c">${r}</text><text x="500" y="${338 + i * 104}" font-size="39" font-weight="600" fill="#1b2430">${v}</text>`).join("")}</g></svg>`;
const credencial = await sharp(Buffer.from(tarjeta)).composite([{ input: await sharp(retrato).rotate(-1.2, { background: "#fdfcf8" }).toBuffer(), left: 146, top: 288 }]).jpeg({ quality: 88 }).toFile("public/ejemplos/credencial.jpg");
console.log("credencial.jpg", credencial.width, credencial.height, credencial.size);
