#!/usr/bin/env node
/**
 * Arma `src/modules/mapa/datos/ciudades.json`: las ciudades del mundo con su
 * nombre en español, para poder decir «a 45 km de Ciudad, País».
 *
 *   node scripts/mundo/ciudades.mjs <ne_10m_populated_places.dbf>
 *
 * El archivo sale de Natural Earth (dominio público), de
 * https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/
 *
 * Trae un nombre en español por lugar, pero viene de una enciclopedia que edita
 * cualquiera: en la versión 5.1.2 hay bromas, capitales cambiadas por otra
 * ciudad y «Municipio de…». Por eso el nombre en español se acepta solo si es el
 * mismo con tildes, si se le parece, o si está en la lista revisada a mano.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SALIDA = fileURLToPath(new URL("../../src/modules/mapa/datos/ciudades.json", import.meta.url));

/** Se parecen, pero el nombre en español es de otro lugar, está mal o no se usa. */
const NO = new Set([
    "Tongue|GB", "Pyongsan|KP", "Buffalo|US", "Monterey|US", "Cape Coral|US", "Syracuse|US", "New Iberia|US", "Port Augusta|AU",
    "New Plymouth|NZ", "Palmerston North|NZ", "Lake Louise|CA", "Cape Dorset|CA", "Montego Bay|JM", "Mazatlán|MX", "Villa Ahumada|MX",
    "Barra do Garças|BR", "Barra do Bugres|BR", "São Francisco do Sul|BR", "Ponta Porã|BR", "Ust-Olenyok|RU", "Kazachye|RU", "Jianmen|CN",
    "Mossel Bay|ZA", "Mmabatho|ZA", "Kingston South East|AU", "Bairin Zuoqi|CN", "Saint George's|GD", "Saint John's|AG", "Chaghcharan|AF",
    "Sheberghan|AF", "Baghlan|AF", "Feyzabad|AF", "Pol-e Khomri|AF", "Andkhvoy|AF", "Karokh|AF", "Horlivka|UA", "Makiyivka|UA", "Drohobych|UA",
    "Khmelnytskyy|UA", "Hubballi|IN", "Mangaluru|IN", "Ballari|IN", "Belagavi|IN", "Vijayapura|IN", "Tumakuru|IN", "Shivamogga|IN",
    "Hosapete|IN", "Shalqar|KZ", "Rudniy|KZ", "Zambezi|ZM", "Omchak|RU", "Kandalaksha|RU", "Mascara|DZ", "Saki|AZ", "Gadabay|AZ", "Qabala|AZ",
    "Hotan|CN", "Port Elizabeth|ZA", "Villarica|PY", "El Cayo|BZ", "Constanța|RO", "Atlixco|MX",
]);

/** Muy distintos o más largos, y el nombre en español es el bueno. */
const SI = new Set([
    "Sakarya|TR", "Nueva San Salvador|SV", "Mainz|DE", "Chur|CH", "Illichivsk|UA", "Celeken|TM", "Buzmeyin|TM", "Icel|TR",
    "Al Khalil|PS", "Dayr az Zawr|SY", "Al Fujayrah|AE", "Khiwa|UZ", "Qoqon|UZ", "Uroteppa|TJ", "Afyon|TR", "Al Qunaytirah|SY",
    "Kerkira|GR", "Chalkida|GR", "Dumyat|EG", "Rashid|EG", "Liège|BE", "Brugge|BE", "Antwerpen|BE", "Lemosos|CY", "Khujand|TJ", "Nice|FR",
    "Ṭarābulus|LB", "Jullundur|IN", "Sousse|TN", "Lviv|UA", "Kharkiv|UA", "İzmir|TR", "Al-Ubayyid|SD", "The Hague|NL", "Kyzyl|RU", "Kraków|PL",
    "El Faiyum|EG", "Xigaze|CN", "Bordeaux|FR", "Venice|IT", "Tunis|TN", "Thessaloniki|GR", "Varanasi|IN", "Jeddah|SA", "Warsaw|PL",
    "Guangzhou|CN", "København|DK", "Dhaka|BD", "Algiers|DZ", "Chattogram|BD", "Geneva|CH", "London|GB", "Beijing|CN", "Mumbai|IN", "Kolkata|IN",
    "Regensburg|DE", "Braunschweig|DE", "Saida|LB", "Baydhabo|SO", "Marka|SO", "Gaalkacyo|SO", "Ad Dakhla|EH", "As Sulaymaniyah|IQ",
    "Wrocław|PL", "Zyryanovsk|KZ", "Quezon City|PH", "Oujda|MA", "Meknes|MA", "Buyant-Uhaa|MN", "Key West|US", "Dund-Us|MN", "Tuticorin|IN",
    "Nazret|ET", "Loubomo|CG", "Kyakhta|RU", "Okha|RU", "Fox Bay|FK", "Vatican City|VA", "Piraeus|GR", "Hania|GR", "Louangphrabang|LA",
    "Belize City|BZ", "Tarawa|KI", "Andorra|AD", "Benin City|NG", "Rostov|RU", "Laayoune|EH", "Las Palmas|ES", "Panama City|PA",
    "Ulaanbaatar|MN", "Guatemala City|GT", "St. John's|CA", "Valletta|MT", "Makkah|SA", "Havana|CU", "Kuwait City|KW", "Cape Town|ZA",
    "Mexico City|MX", "Cairo|EG", "Matruh|EG", "Stoke|GB", "Palma|ES", "Castello|ES", "Mocambique|MZ", "Santa Cruz|BO", "Bella Vista|PY",
]);

/** Los que no se arreglan con ninguna de las dos columnas. */
const A_MANO = {
    "Port-De-Paix|HT": "Port-de-Paix", "Kryvyy Rih|UA": "Krivi Rig", "Kirovohrad|UA": "Kropivnitski", "Horlivka|UA": "Hórlivka", "Makiyivka|UA": "Makíivka",
    "Khmelnytskyy|UA": "Jmelnitski", "Kondoz|AF": "Kunduz", "Baghlan|AF": "Baglán", "Doline|CA": "Deline", "Autlan|MX": "Autlán", "Juchitan|MX": "Juchitán",
    "Acatlan|MX": "Acatlán", "Jaltipan|MX": "Jáltipan", "Tecpan|MX": "Técpan", "Coalcoman|MX": "Coalcomán", "San Nicolas|AR": "San Nicolás",
    "Jaboatao|BR": "Jaboatão", "Freiburg|DE": "Friburgo de Brisgovia", "Turnovo|BG": "Veliko Tarnovo", "Artigas Base|AQ": "Base Artigas",
    "Capitan Arturo Prat Station|AQ": "Base Arturo Prat", "Base Presidente Montalva|AQ": "Base Presidente Frei", "Escudero Base|AQ": "Base Escudero",
    "Gen. O'Higgins Base|AQ": "Base O'Higgins", "Zucchelli Station|AQ": "Base Zucchelli", "Villarica|PY": "Villarrica", "Fargona|UZ": "Ferganá",
    "Raoul Island Station|NZ": "Isla Raoul", "Truc Giang|VN": "Ben Tre", "Hong Gai|VN": "Ha Long", "Buon Me Thuot|VN": "Buon Ma Thuot", "Lao Chi|VN": "Lao Cai", "Play Ku|VN": "Pleiku", "Ho Chi Minh City|VN": "Ciudad Ho Chi Minh", "San Jose|BO": "San José de Chiquitos", "Suchboatar|MN": "Süjbaatar",
};

/** Los países que se dicen más corto que en la lista de Unicode. */
const PAISES = { HK: "Hong Kong", MO: "Macao", MM: "Birmania", PS: "Palestina", TR: "Turquía", CD: "República Democrática del Congo", CG: "Congo", AQ: "Antártica", CI: "Costa de Marfil", TL: "Timor Oriental", RO: "Rumania", GS: "Georgias del Sur", VI: "Islas Vírgenes" };

const tabla = readFileSync(process.argv[2] ?? "");
const [filas, inicio, largo] = [tabla.readUInt32LE(4), tabla.readUInt16LE(8), tabla.readUInt16LE(10)];
const columnas = new Map();
for (let o = 32, p = 1; tabla[o] !== 13; o += 32) {
    columnas.set(tabla.toString("latin1", o, o + 11).split("\0")[0], [p, tabla[o + 16]]);
    p += tabla[o + 16];
}
const lee = (i, columna) => {
    const [p, n] = columnas.get(columna);
    return tabla.toString("utf8", inicio + i * largo + p, inicio + i * largo + p + n).replace(/[\s\0]+/g, " ").trim();
};

const pelado = (s) => s.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
const palabras = (s) => (s.match(/[^\s'’-]+/g) ?? []).length;
/** Letras que se leen en español y en sus vecinos; el resto se queda con el nombre internacional. */
const LEGIBLE = /^[A-Za-zÀ-ÖØ-öø-ÿĀ-ſȘșȚț0-9 .,'’()/-]+$/;

/** Qué tanto se parecen: dos veces el largo de la subsecuencia común partido por los dos largos: 1 es igual. */
function parecido(a, b) {
    let antes = new Array(b.length + 1).fill(0);
    for (const letra of a) {
        const fila = [0];
        for (let j = 1; j <= b.length; j++) fila[j] = letra === b[j - 1] ? antes[j - 1] + 1 : Math.max(antes[j], fila[j - 1]);
        antes = fila;
    }
    return a.length + b.length ? (2 * antes[b.length]) / (a.length + b.length) : 0;
}

function nombre(ingles, espanol, pais) {
    const llave = `${ingles}|${pais}`;
    if (A_MANO[llave]) return A_MANO[llave];
    const [a, b] = [pelado(ingles), pelado(espanol)];
    const sirve =
        LEGIBLE.test(espanol) &&
        /^[^a-zà-ÿ]/.test(espanol) &&
        !NO.has(llave) &&
        (a === b || SI.has(llave) || (pais === "AQ" && /^(Base|Isla|Estación) /.test(espanol)) || (palabras(espanol) <= palabras(ingles) && parecido(a, b) >= 0.62));
    const dicho = pais === "VN" ? ingles.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replaceAll("Đ", "D").replaceAll("đ", "d") : sirve ? espanol : ingles;
    return dicho.replace(/^St\. /, "Saint ").replace(/^Ft\. /, "Fort ").replace(/^Mt\. /, "Mount ").replaceAll("’", "'").replace(/[āēīōūĀĒĪŌŪ]/g, (c) => (pais === "LV" || pais === "NZ" ? c : c.normalize("NFD")[0]));
}

/** El archivo deja en blanco o a nombre de quien ocupa los territorios en disputa; aquí van como en Naciones Unidas. */
function pais(i, la, lo) {
    const iso = lee(i, "ISO_A2");
    const de = lee(i, "ADM0NAME");
    if (iso === "MA" && la < 27.66 && lo < -8.67) return "EH";
    if (iso === "RU" && la > 44.3 && la < 46.2 && lo > 32.4 && lo < 36.65) return "UA";
    if (/^[A-Z]{2}$/.test(iso)) return iso;
    return { Kosovo: "XK", Somaliland: "SO", "Northern Cyprus": "CY" }[de] ?? "";
}

const lugares = [];
const cambios = [];
for (let i = 0; i < filas; i++) {
    const la = Math.round(Number(lee(i, "LATITUDE")) * 100) / 100;
    const lo = Math.round(Number(lee(i, "LONGITUDE")) * 100) / 100;
    const de = pais(i, la, lo);
    const [ingles, espanol] = [lee(i, "NAME"), lee(i, "NAME_ES")];
    if (!de) {
        console.error(`sin país: ${ingles} (${lee(i, "ADM0NAME")}, ${lee(i, "ISO_A2")})`);
        continue;
    }
    const gente = Number(lee(i, "POP_MAX")) || 0;
    const capital = lee(i, "FEATURECLA") === "Admin-0 capital";
    const dicho = nombre(ingles, espanol, de);
    if (dicho !== ingles) cambios.push(`${ingles}|${de} → ${dicho}`);
    lugares.push([dicho, de, la, lo, capital || gente >= 1e6 ? 3 : gente >= 1e5 ? 2 : 1]);
}
lugares.sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[0].localeCompare(b[0], "es")));

const region = new Intl.DisplayNames("es", { type: "region" });
const paises = Object.fromEntries([...new Set(lugares.map((l) => l[1]))].map((iso) => [iso, PAISES[iso] ?? region.of(iso)]));

writeFileSync(
    SALIDA,
    `{"paises":${JSON.stringify(paises)},\n"lugares":[\n${lugares.map((l) => JSON.stringify(l)).join(",\n")}\n]}\n`,
);
console.log(`${lugares.length} lugares en ${Object.keys(paises).length} países, ${cambios.length} con otro nombre que el internacional`);
if (process.argv[3] === "--cambios") console.log(cambios.join("\n"));
