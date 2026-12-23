/**
 * Los PNG de cada temporada y de los atajos nuevos (ver scripts/iconos-temporada.mjs). Rasteriza con sharp.
 */
import sharp from "sharp";
import { atajoSvg, marcaSvg } from "../src/components/brand/marca.ts";
import { GLIFOS } from "../src/modules/temporadas/glifos.ts";

const TEMPORADAS = ["navidad", "anio-nuevo", "san-valentin", "pascua", "fiestas-patrias", "halloween"];

/** Íconos de los atajos del manifiesto: dibujo propio en la rejilla de 24, con la partícula turquesa de la marca. */
const ATAJOS = {
    juegos: '<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="15.6" cy="11.4" r="1" fill="#5eead4" stroke="none"/><circle cx="17.8" cy="13.6" r="1" fill="#eef2f6" stroke="none"/>',
    ia: '<path d="M10.5 3.5 12.3 9.2 18 11 12.3 12.8 10.5 18.5 8.7 12.8 3 11 8.7 9.2Z"/><circle cx="18.6" cy="5" r="1.4" fill="#5eead4" stroke="none"/>',
};

/** Chrome baja el de 192 al abrir cualquier página: con 256 colores se ve igual y pesa menos de la mitad. */
const OPCIONES = { 192: { palette: true, colours: 256, dither: .8, compressionLevel: 9, effort: 10 } };
const png = (svg, lado) => sharp(Buffer.from(svg), { density: Math.ceil((72 * lado) / 64) }).resize(lado, lado).png(OPCIONES[lado] ?? { compressionLevel: 9 }).toBuffer();

export async function iconos() {
    const salida = [];
    for (const t of TEMPORADAS) {
        salida.push([`temporada/${t}/icon-192.png`, await png(marcaSvg("app", GLIFOS[t]), 192)]);
        salida.push([`temporada/${t}/icon-512.png`, await png(marcaSvg("app", GLIFOS[t]), 512)]);
        salida.push([`temporada/${t}/icon-maskable-512.png`, await png(marcaSvg("maskable", GLIFOS[t]), 512)]);
    }
    for (const [nombre, icono] of Object.entries(ATAJOS)) salida.push([`atajos/${nombre}-96.png`, await png(atajoSvg(icono), 96)]);
    return salida;
}
