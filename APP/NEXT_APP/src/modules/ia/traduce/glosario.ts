/**
 * El español de Chile para un traductor que aprendió español de todas partes. Antes de traducir al inglés, lo chileno pasa a un
 * español que el modelo conoce («la guagua» → «el bebé», «10 lucas» → «10.000 pesos»); al traducir al español, al revés
 * («gasolina» → «bencina»). Cada cambio se muestra y se puede deshacer: ninguna regla se aplica a escondidas.
 *
 * Solo están las palabras que el modelo traduce mal sin ayuda (medido frase por frase) y que casi no tienen otro sentido.
 */

export interface Cambio { de: string; a: string; clave: string }
type Regla = readonly [patron: string, a: string | ((m: RegExpExecArray) => string)];

const LETRA = "a-záéíóúüñ", miles = new Intl.NumberFormat("es-CL");
const numero = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));
const EN_LETRAS: Record<string, string> = { una: "mil", dos: "dos mil", tres: "tres mil", cuatro: "cuatro mil", cinco: "cinco mil", seis: "seis mil", siete: "siete mil", ocho: "ocho mil", nueve: "nueve mil", diez: "diez mil", quince: "quince mil", veinte: "veinte mil", treinta: "treinta mil", cuarenta: "cuarenta mil", cincuenta: "cincuenta mil", cien: "cien mil" };
/** El artículo y lo que lo acompaña, cuando la palabra cambia de género («la guagua» → «el bebé»). */
const AL_MASCULINO: Record<string, string> = { la: "el", una: "un", esa: "ese", esta: "este", otra: "otro", "de la": "del", "a la": "al", "en la": "en el", las: "los", unas: "unos", esas: "esos", estas: "estos", otras: "otros", mi: "mi", tu: "tu", su: "su" };
const art = Object.keys(AL_MASCULINO).sort((a, b) => b.length - a.length).join("|");
/** Los adjetivos más corrientes detrás de esas palabras también cambian: «la guagua chica» → «el bebé pequeño». */
const ADJ = "(chica|enferma|sana|reci[eé]n nacida|dormida|llena|vac[ií]a|nueva|vieja|falsa|mala|buena|cara|barata|perdida|vencida)";
const concuerda = (x: string) => (/^chica$/i.test(x) ? "pequeño" : x.replace(/a$/, "o"));
const genero = (singular: string, plural: string, a: string, as: string): Regla[] => [
    [`(${art}) ${plural} ${ADJ}s`, (m) => `${AL_MASCULINO[m[1]!.toLowerCase()]} ${as} ${concuerda(m[2]!)}s`], [`(${art}) ${singular} ${ADJ}`, (m) => `${AL_MASCULINO[m[1]!.toLowerCase()]} ${a} ${concuerda(m[2]!)}`],
    [`(${art}) ${plural}`, (m) => `${AL_MASCULINO[m[1]!.toLowerCase()]} ${as}`], [`(${art}) ${singular}`, (m) => `${AL_MASCULINO[m[1]!.toLowerCase()]} ${a}`], [plural, as], [singular, a],
];

const FALTAR: Record<string, string> = { hacer: "faltar", hago: "falto", haces: "faltas", hace: "falta", hacemos: "faltamos", hacen: "faltan", hice: "falté", hiciste: "faltaste", hizo: "faltó", hicimos: "faltamos", hicieron: "faltaron", haciendo: "faltando" };

/** Lo que se avería y se repara: «se echó a perder» y «arreglo» quieren decir otra cosa con la leche o con las flores. */
const APARATO = "(?:c[aá]lifont|calefont|auto|camioneta|moto|micro|refri|refrigerador|lavadora|secadora|estufa|cocina|horno|computador|notebook|celular|tele|televisor|impresora|ascensor|port[oó]n|bomba|motor|m[aá]quina|cit[oó]fono|alarma)(?![a-záéíóúñ])";

/** Las frases van antes que las palabras: en cada lugar gana la primera que calza. */
export const AL_NEUTRO: Regla[] = [
    // Plata
    ["(\\d+(?:[.,]\\d+)?) lucas?", (m) => `${miles.format(Math.round(numero(m[1]!) * 1000))} pesos`], [`(${Object.keys(EN_LETRAS).join("|")}) lucas?`, (m) => `${EN_LETRAS[m[1]!.toLowerCase()]} pesos`],
    ["(\\d+(?:,\\d+)?) palos", (m) => `${m[1]} millones de pesos`], ["(\\d+) gambas?", (m) => `${miles.format(numero(m[1]!) * 100)} pesos`],
    // Modos de decir
    [`(se(?: me| te| le| nos| les)?) ech[oó] a perder(?= (?:el|la|mi|tu|su|un|una) ${APARATO})`, (m) => `${m[1]} averió`], [`(el|un|este|ese|otro|del|al) arreglo(?= (?:del|de (?:la|mi|tu|su|un|una)) ${APARATO})`, (m) => `${AL_FEMENINO[m[1]!.toLowerCase()]} reparación`],
    ["al tiro|altiro", "de inmediato"], ["¿cach[aá](?:i|s)\\?", "¿entiendes?"], ["no cacho", "no entiendo"], ["ni ah[ií] con", "sin ningún interés en"], ["(me|te|le|nos|les) carga", (m) => `${m[1]} molesta mucho`], ["(me|te|le|nos|les) cargan", (m) => `${m[1]} molestan mucho`],
    ["(hacer|hago|haces|hace|hacemos|hacen|hice|hiciste|hizo|hicimos|hicieron|haciendo) (?:la )?cimarra", (m) => `${FALTAR[m[1]!.toLowerCase()]} a clases sin permiso`], ["(?:una|la) vaca para", "una colecta para"], ["perro muerto", "irse sin pagar"], ["(tomar|tomo|tomas|toma|tomamos|toman|tomemos|tom[eé]|tomaste|tom[oó]|tomaron|tomando) once(?! [a-záéíóú]*(?:s|es)(?![a-záéíóú]))", (m) => `${m[1]} el té de la tarde`], ["(?:a|para) la once", "a la hora del té"], ["m[aá]s rato", "más tarde"], ["denantes?", "hace un rato"],
    ["(hay|hab[ií]a|hubo|con) (?:un |mucho |harto )?taco", (m) => `${m[1]} mucho tráfico`], ["tacos en la (autopista|carretera|ruta|costanera|alameda)", (m) => `atascos en la ${m[1]}`], ["qu[eé] lata", "qué fastidio"], ["(s[ií]|no|ya|bueno|claro|vamos|obvio),? po", (m) => m[1]!],
    // Gente y casa
    ...genero("guagua", "guaguas", "bebé", "bebés"), ...genero("guagüita", "guagüitas", "bebé", "bebés"), ["cabros chicos", "niños"], ["cabro chico", "niño"], ["cabra chica", "niña"], ["cabros", "muchachos"], ["cabro", "muchacho"], ["pololos", "novios"], ["pololo", "novio"], ["pololas", "novias"], ["polola", "novia"], ["pololeando", "de novios"],
    ["g[aá]sfiter|gasfitero", "plomero"], ["ampolletas", "bombillas"], ["ampolleta", "bombilla"], ["frazadas", "mantas"], ["frazada", "manta"], ["parafina", "queroseno"], ["balones de gas", "cilindros de gas"], ["bal[oó]n de gas", "cilindro de gas"], ["c[aá]lifont|calefont", "calentador de agua"], ["conserjes", "porteros del edificio"], ["conserje", "portero del edificio"], ["gastos comunes", "gastos de administración del edificio"], ["living", "sala de estar"],
    // Comida
    ["porotos verdes", "judías verdes"], ["porotos", "frijoles"], ["poroto", "frijol"], ["paltas", "aguacates"], ["palta", "aguacate"], ["pastel de choclo", "pastel de maíz"], ["choclos", "mazorcas de maíz"], ["choclo", "maíz"], ["zapallo italiano", "calabacín"], ["zapallo", "calabaza"], ["betarragas", "remolachas"], ["betarraga", "remolacha"], ["(un|dos|tres|cuatro|unos) completos?", (m) => (m[1]!.toLowerCase() === "un" ? "un perro caliente" : `${m[1]} perros calientes`)], ["marraquetas", "panes"], ["marraqueta", "pan"], ["copete", "alcohol"], ["carretear", "salir de fiesta"], ["carretes", "fiestas"], ["carrete", "fiesta"], ["colaci[oó]n", "almuerzo"],
    // Calle, compras y papeles
    ...genero("micro", "micros", "autobús", "autobuses"), ["(el|un|otro|del|al) micro", (m) => `${m[1]} autobús`], ["en micro", "en autobús"], ["bencineras", "gasolineras"], ["bencinera", "gasolinera"], ["bencina", "gasolina"], ["boletas de honorarios", "facturas de trabajo independiente"], ["boleta de honorarios", "factura de trabajo independiente"], ...genero("boleta", "boletas", "recibo", "recibos"), ["(a la|en la|de la) feria", (m) => `${{ "a la": "al", "en la": "en el", "de la": "del" }[m[1]!.toLowerCase()]!} mercado`], ["finiquito", "liquidación de fin de contrato"], ["isapres", "seguros de salud privados"], ["isapre", "seguro de salud privado"], ["(al|del) jard[ií]n", (m) => `${m[1] === "al" ? "a la" : "de la"} guardería`], ["pegas", "trabajos"], ["pega", "trabajo"], ["mantenci[oó]n", "mantenimiento"],
    // Ropa y cuerpo
    ["poleras", "camisetas"], ["polera", "camiseta"], ["polerones", "sudaderas"], ["poler[oó]n", "sudadera"], ["guata", "barriga"], ["parches? curita", "tirita"],
    // Cómo es algo
    ["fomes", "aburridos"], ["fome", "aburrido"], ["bac[aá]n", "genial"], ["cu[aá]tic[oa]", "exagerado"], ["harto", "mucho"], ["harta", "mucha"], ["hartos", "muchos"], ["hartas", "muchas"], ["cahu[ií]n", "chisme"], ["cahuines", "chismes"],
];

/** El mismo cambio de género, hacia el femenino («el aguacate» → «la palta»). */
const AL_FEMENINO: Record<string, string> = { el: "la", un: "una", este: "esta", ese: "esa", otro: "otra", del: "de la", al: "a la", los: "las", unos: "unas", estos: "estas", esos: "esas", otros: "otras", muchos: "muchas", algunos: "algunas", pocos: "pocas" };
const artM = Object.keys(AL_FEMENINO).sort((a, b) => b.length - a.length).join("|");
/** Si sigue un adjetivo («aguacates maduros»), cambiar solo el nombre lo dejaría mal: esa se queda como está. */
const SOLO = `(?! [${LETRA}]{3,}[oa]s?(?![${LETRA}]))`;
const femenino = (singular: string, plural: string, a: string, as: string): Regla[] => [
    [`(${artM}) ${plural}${SOLO}`, (m) => `${AL_FEMENINO[m[1]!.toLowerCase()]} ${as}`], [`(${artM}) ${singular}${SOLO}`, (m) => `${AL_FEMENINO[m[1]!.toLowerCase()]} ${a}`], [`${plural}${SOLO}`, as], [`${singular}${SOLO}`, a],
];

/** Al revés, para lo que sale del inglés: solo cambios que en Chile son la palabra de todos los días. */
export const AL_CHILENO: Regla[] = [
    ["gasolineras", "bencineras"], ["gasolinera", "bencinera"], ["gasolina", "bencina"], ...femenino("aguacate", "aguacates", "palta", "paltas"), ["frijoles", "porotos"], ...genero("judía verde", "judías verdes", "poroto verde", "porotos verdes"), ["fresas", "frutillas"], ["fresa", "frutilla"], ["melocotones", "duraznos"], ["melocotón", "durazno"], ["mazorcas de maíz", "choclos"], ["coches", "autos"], ["coche(?! de)", "auto"], ["calabacines", "zapallos italianos"], ["calabacín", "zapallo italiano"], ["remolachas", "betarragas"], ["remolacha", "betarraga"], ["plomeros|fontaneros", "gásfiters"], ["plomero|fontanero", "gásfiter"], ["bombillas", "ampolletas"], ["bombilla", "ampolleta"], ["cochecitos", "coches de guagua"], ["cochecito(?: del beb[eé]| de beb[eé])?", "coche de guagua"], ["camisetas", "poleras"], ["camiseta", "polera"], ["sudaderas", "polerones"], ["sudadera", "polerón"], ["autobuses", "buses"], ["autobús", "bus"], ["ordenadores", "computadores"], ["ordenador", "computador"],  ["móviles", "celulares"], ["teléfono móvil", "celular"], ["aparcamiento", "estacionamiento"], ["aparcar", "estacionar"], ["conducir", "manejar"], ["alquileres", "arriendos"], ["alquiler", "arriendo"], ["alquilar", "arrendar"], ["inquilinos", "arrendatarios"], ["inquilino", "arrendatario"], ["apartamentos", "departamentos"], ["apartamento", "departamento"], ["mantenimiento", "mantención"], ["zumo", "jugo"], ["patatas", "papas"], ["patata", "papa"], ["coger", "tomar"], ["vosotros", "ustedes"], ["vale", "ya"],
];

const compilar = (r: Regla[]) => r.map(([p, a]) => [new RegExp(`(?:${p})(?![${LETRA}\\d])`, "iy"), a] as const);
const NEUTRO = compilar(AL_NEUTRO), CHILENO = compilar(AL_CHILENO), INICIO = new RegExp(`[${LETRA}\\d¿]`, "i");
const mayuscula = (de: string, a: string) => { const d = de.replace(/^¿/, "")[0] ?? ""; return a && d !== d.toLowerCase() ? a.replace(/^(¿?)(.)/, (_, s: string, c: string) => s + c.toUpperCase()) : a; };

/** Pasa el texto por las reglas, salvo las que la persona apagó (`sin`, por su `clave`). */
function pasar(texto: string, reglas: ReturnType<typeof compilar>, sin: ReadonlySet<string>): { texto: string; cambios: Cambio[] } {
    let sale = "", i = 0; const cambios: Cambio[] = [];
    while (i < texto.length) {
        // Solo al comienzo de una palabra.
        if (!INICIO.test(texto[i]!) || (i > 0 && INICIO.test(texto[i - 1]!) && texto[i - 1] !== "¿")) { sale += texto[i++]; continue; }
        let hecho = false;
        for (const [re, a] of reglas) {
            re.lastIndex = i; const m = re.exec(texto); if (!m) continue;
            const de = m[0], clave = de.toLowerCase(), por = mayuscula(de, typeof a === "string" ? a : a(m));
            if (sin.has(clave) || por === de) continue;
            sale += por; i += de.length; hecho = true;
            if (!cambios.some((c) => c.clave === clave)) cambios.push({ de, a: por, clave });
            break;
        }
        if (!hecho) sale += texto[i++];
    }
    return { texto: sale, cambios };
}
const NADA: ReadonlySet<string> = new Set();
export const alNeutro = (t: string, sin = NADA) => pasar(t, NEUTRO, sin);
export const alChileno = (t: string, sin = NADA) => pasar(t, CHILENO, sin);
