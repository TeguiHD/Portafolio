import { cantidades, plano, valorDe } from "@/modules/ia/letra-chica/numeros";
import { frases, parrafos, type Tramo } from "@/modules/ia/subraya/pasajes";

/**
 * De una carta a lo que hay que saber de ella: qué piden, hasta cuándo, cuánto y qué pasa si no. Son reglas escritas, no un modelo: cada dato trae el
 * lugar de la frase de donde salió, para que se pueda comprobar. Lo que no calza con ninguna regla no se inventa: queda fuera, y la página lo dice.
 */
export type Unidad = "hora" | "dia" | "semana" | "mes" | "ano";
/** Qué días cuentan. `null`: la carta no lo dice. */
export type Dias = "habiles" | "corridos" | null;
/** Desde cuándo corre: desde que llega el aviso, desde la fecha de la carta, o desde otra cosa que la carta nombra. */
export type Desde = "aviso" | "carta" | "otro";
interface Base extends Tramo { frase: Tramo; /** Quién tiene que cumplirlo: quien recibe la carta o quien la manda. */ quien: "tu" | "ellos" }
export interface PlazoContado extends Base { clase: "contado"; cantidad: number; unidad: Unidad; dias: Dias; desde: Desde; /** Se cuenta hacia atrás: hay que hacerlo esa cantidad de tiempo antes de algo. */ antes: boolean }
export interface PlazoFecha extends Base { clase: "fecha"; fecha: string; hora: string | null; /** Hay que presentarse ese día, no solo antes. */ cita: boolean; /** La carta no dice el año: es el que queda más cerca. */ sinAnio: boolean }
export type Plazo = PlazoContado | PlazoFecha;
export interface Monto extends Tramo { frase: Tramo; valor: number; moneda: "$" | "UF" | "UTM" | "US$"; de_que: string }
export interface Contacto extends Tramo { clase: "correo" | "telefono" | "web"; valor: string }
export interface Leida {
    /** El texto con los renglones ya unidos: todos los tramos son sobre este. */
    texto: string; fecha: string | null; plazos: Plazo[]; pedidos: Tramo[]; montos: Monto[]; siNo: Tramo[]; contactos: Contacto[];
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
/** «05-ENE-2027», «01 Sep 2023»: las boletas abrevian el mes, y ahí siempre va el año. */
const CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DIA_SEMANA = "(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)";
const NUM = String.raw`\d{1,2}|primero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|veinti[a-z]+|treinta(?: y uno?)?`;
/** «Dos mil veintiséis»: los tribunales escriben el año en palabras. */
const ANIO = String.raw`dos\s+mil\s+(?:veinti(?:uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)|treinta)`, anioDe = (a: string) => (a.startsWith("dos") ? 2000 + valorDe(a.replace(/^dos\s+mil\s+/, "")) : a.length === 2 ? 2000 + +a : +a);
const FECHA = new RegExp(String.raw`(?:\b${DIA_SEMANA},?\s+)?(?:(?<![\d.])(${NUM})\s*°?\s+(?:de\s+)?(${MESES.join("|")}|setiembre)(?:\s+(?:de\s+|del\s+)?(?:ano\s+)?(20\d\d|${ANIO})\b)?|(?<![\d./-])(\d{1,2})\s?[-/.]\s?(\d{1,2})\s?[-/.]\s?(20\d\d|\d\d)(?![\d/-])|(?<![\d./-])(\d{1,2})[\s/.-]{1,2}(${CORTOS.join("|")})t?\.?[\s/.-]{1,2}(20\d\d|\d\d)(?![\d/-])|(?<![\d./-])(\d{1,2})/(\d{1,2})(?![\d/.-]*\d))`, "g");
const dos = (n: number) => String(n).padStart(2, "0");
const existe = (a: number, m: number, d: number) => m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(a, m, 0)).getUTCDate();
interface Hallada extends Tramo { dia: number; mes: number; anio: number | null; /** «15/01», que también puede ser una cuota o un artículo. */ corta: boolean }

/** Las fechas del texto plano, con su lugar. Sin año quedan con `null`: lo pone quien llama, que sabe de cuándo es la carta. */
export function fechasEn(p: string): Hallada[] {
    return [...p.matchAll(FECHA)].map((m) => {
        if (m[10] !== undefined) return { de: m.index, a: m.index + m[0].length, dia: +m[10], mes: +m[11]!, anio: null, corta: true };
        const enCifras = m[4] !== undefined, corto = m[7] !== undefined, mes = corto ? CORTOS.indexOf(m[8]!) + 1 : enCifras ? +m[5]! : m[2] === "setiembre" ? 9 : MESES.indexOf(m[2]!) + 1;
        const dia = corto ? +m[7]! : enCifras ? +m[4]! : m[1] === "primero" ? 1 : valorDe(m[1]!), a = corto ? m[9]! : enCifras ? m[6]! : m[3];
        return { de: m.index, a: m.index + m[0].length, dia, mes, anio: a ? anioDe(a) : null, corta: false };
    }).filter((f) => existe(f.anio ?? 2024, f.mes, f.dia));
}

const ORDINAL: Record<string, number> = { primer: 1, primero: 1, segundo: 2, tercer: 3, tercero: 3, cuarto: 4, quinto: 5, sexto: 6, septimo: 7, octavo: 8, noveno: 9, decimo: 10, decimoquinto: 15, vigesimo: 20, trigesimo: 30 };
const ORDINALES = Object.keys(ORDINAL).sort((a, b) => b.length - a.length).join("|");

/** Lo que viene antes del número y lo vuelve un plazo («dentro de», «plazo máximo de», «tiene»). */
const ABRE = /(?:\bdentro\s+(?:de|del)(?:\s+(?:un|el|los|las|dicho))?(?:\s+(?:plazo|termino|lapso|periodo))?(?:\s+(?:fatal|legal|maximo|perentorio|improrrogable|total))*(?:\s+de)?(?:\s+(?:los|las))?(?:\s+(?:proxim[oa]s|siguientes|primer[oa]s))?|\b(?:plazo|termino)\b[^.;]{0,70}?|\b(?:tiene[ns]?|tendra[ns]?|cuenta[ns]?\s+con|dispone[ns]?\s+de|dispondra[ns]?\s+de|otorg\w+|conced\w+|\bda[nr]?|\bfij\w+)\s+(?:(?:un|el)\s+)?(?:plazo\s+)?(?:de\s+)?(?:hasta\s+)?|\ba\s+mas\s+tardar\s+(?:en|a\s+los)|\bantes\s+de(?:\s+(?:los|las))?|\bhasta(?:\s+(?:los|por))?|\bno\s+(?:mas\s+(?:alla\s+)?de|superior\s+a|mayor\s+a|mayor\s+de|podra\s+exceder\s+(?:de|los))|\bmaximo(?:\s+de)?|\ben(?:\s+(?:las|los))?(?:\s+proxim[oa]s)?|\bproxim[oa]s|\bsiguientes|\ba(?:\s+(?:los|las))?|\b(?:primeros))\s*$/;
/** Lo que viene después del número y también lo vuelve un plazo («hábiles», «contados desde», «para»). */
const CIERRA = /^\s*(?:(?:\(\s*)?(?:habil(?:es)?|corridos?|administrativos|calendario|fatales)\b|(?:,\s*)?(?:contad[oa]s?|a\s+contar|a\s+partir|desde|siguientes|posteriores|para\b|como\s+maximo))/;
/** Tiempos que no son un plazo: cuánto dura algo, cuánto ha pasado, cada cuánto se paga. */
const NO_ANTES = /(?:\bhace(?:\s+(?:mas\s+de|ya))?|\bantiguedad(?:\s+de)?|\bedad(?:\s+de)?|\b(?:mora|atraso|retraso|morosidad)\s+(?:de|superior\s+a|mayor\s+a)(?:\s+mas\s+de)?|(?<!no\s)\b(?:mas|superior(?:es)?|mayor(?:es)?)\s+(?:de|a)|\bdurante(?:\s+(?:los|las))?(?:\s+ultim[oa]s)?|\b(?:los|las)\s+ultim[oa]s|\bcada|\bvigencia\s+(?:de|por)|\bduracion\s+(?:de|por)|\bcontrato\s+(?:de|por|a)|\breposo\s+(?:de|por)|\blicencia\s+(?:medica\s+)?(?:de|por)|\bgarantia\s+de|\bcredito\s+a|\bjornada\s+de|\b(?:arresto|reclusion|clausura|suspension(?:\s+de\s+(?:la\s+)?licencia(?:\s+de\s+conducir)?)?)(?:\s+(?:de|por|hasta|los|un))+(?:\s+\d+\s+a)?|\bequivalentes?\s+a|\bexced(?:a|an|e|en)\s+(?:de|los)|\baument(?:a|ara|aran)\s+en|\b(?:lleva|llevan|suma|acumula)[ns]?)\s*$/;
const NO_DESPUES = /^\s*(?:(?:\(\s*)?(?:corridos|habiles)\s*\)?\s*)?(?:de\s+(?:atraso|mora|retraso|morosidad|antiguedad|edad|garantia|vigencia|duracion|vacaciones|licencia|reposo|trabajo|servicio|suspension|arriendo|experiencia|pena|presidio|carcel|clausura|arresto|reclusion|prohibicion|carencia|gracia|estadia|permanencia|funcionamiento|exhibicion|cada\s+mes)|\batras\b|anteriores|previos|impag[oa]s|vencid[oa]s|adeudad[oa]s|trabajad[oa]s|trascurridos|transcurridos|consecutivos\s+sin|a\s+la\s+semana|al\s+(?:mes|ano|dia))\b/;

/** «Con 5 días de anticipación», «hasta 3 días antes de la audiencia»: se cuenta hacia atrás. */
const HACIA_ATRAS = { antes: /\b(?:anticipacion|antelacion)\b[^.;\d]{0,45}$/, sigue: /^\s*(?:(?:\(\s*)?(?:habiles|corridos)\s*\)?\s*)?(?:de\s+(?:anticipacion|antelacion)|antes\s+del?\b|(?:previos|anteriores)\s+al?\b)/ };
/** «Clausura por un plazo de 30 días»: es lo que dura, no lo que hay para responder. */
const DURA = /\bpor\s+(?:(?:un|el)\s+)?(?:plazo|periodo|termino|lapso|espacio)\s+(?:total\s+|maximo\s+)?de\s*$/, DURABLE = /clausur|suspen|arrest|reclusi|prohib|inhabil|vigen|arriend|contrat/;

/** Lo que hace quien manda la carta. */
const ELLOS = /\b(?:resolver(?:a|emos|an)|responder(?:a|emos|an)|contestar(?:emos)|dar(?:a|emos|an)\s+respuesta|(?:le|les|te|lo|la)\s+(?:informaremos|responderemos|contactaremos|notificaremos|enviaremos|pagaremos|devolveremos)|nos\s+(?:comunicaremos|contactaremos|pondremos)|sera[n]?\s+(?:resuelt|respondid|pagad|depositad|devuelt|tramitad|enviad|entregad|reembolsad)[oa]s?|se\s+(?:le[s]?\s+|te\s+)?(?:informara|comunicara|notificara|devolvera|reembolsara|pagara|enviara|respondera|entregara|repondra|resolvera)n?\b|recibira[s]?\s+(?:una\s+|la\s+)?(?:respuesta|notificacion)|se\s+(?:instruye|ordena)\s+(?:a\s+(?:la|el)|eliminar|devolver|reembolsar|pagar\s+al?)|para\s+(?:resolver|responder(?:le|te)|dar\s+respuesta|pronunciarse|fallar)|(?:plazo|tiempo|lapso)\s+(?:aproximado|estimado)|(?:puede|podria|suele)\s+(?:demorar|tardar|extenderse)|(?:demora|tarda)\b|(?:el|la|los|las|nuestr[oa])\s+(?:servicio|superintendencia|tesoreria|municipalidad|direccion|director[a]?|tribunal|compania|empresa|institucion|isapre|banco|aseguradora|caja|mutual|comision|administracion|universidad|inspeccion|establecimiento|colegio|sostenedor|operador|proveedor|empleador|arrendador|ministerio|autoridad)\b[^.;,]{0,60}?\s+(?:tiene|tendra|debe|debera|dispone|dispondra|resolvera|respondera|emitira|dictara|pagara|notificara|informara|comunicara|devolvera))/g;
/** Lo que le toca a quien la recibe. */
const TUYO = /(?<!\ba\s)\b(?:usted(?:es)?|uds?\.)|\b(?:podras|deberas|debes|puedes|tienes|tendras|dispones|tu|tus)\b|\b(?:debe|debera|puede|podra|para|sirvase|a\s+fin\s+de)\s+(?:reclamar|apelar|pagar|presentar|interponer|impugnar|deducir|contestar|oponer|formular|retirar|desocupar|restituir|comparecer|concurrir|acompanar|acreditar|regularizar|retractar|renunciar|evacuar|subsanar)|\b(?:pague|presente(?:se)?|responda|comparezca|acerquese|regularice|acompane|retire|restituya|desocupe)\b/g;
/** De quién es el plazo: manda lo que se nombra más cerca. Ante la duda es de quien lee, que es a quien le cuesta perderlo. */
function deQuien(t: string, donde: number): "tu" | "ellos" {
    const cerca = (r: RegExp) => Math.min(Infinity, ...[...t.matchAll(r)].map((m) => (m.index <= donde ? Math.max(0, donde - m.index - m[0].length) : (m.index - donde) * 1.3) + (/;/.test(t.slice(Math.min(m.index, donde), Math.max(m.index, donde))) ? 200 : 0)));
    return cerca(ELLOS) < cerca(TUYO) ? "ellos" : "tu";
}
const PEDIDO = /\b(?:deber(?:a|an|as)|debe[ns]?|tendra\s+que|tiene\s+que|(?:se|le|les|lo|la|te)\s+(?:requiere|solicita|solicitamos|pide|pedimos|cita|notifica\s+que\s+debe|intima|ordena|exige|conmina|insta|invita|emplaza|requerimos)|solicitamos|requerimos|rogamos|agradeceremos|sirvase|favor\s+de|por\s+favor|comparezca|presentese|acerquese|acercarse|pague|regularice|acompane|es\s+(?:necesario|obligatorio|indispensable)|requierase|paguese|citese|restituya|desocupe|vengan\s+las\s+partes|ha\s+sido\s+citad[oa]|esta\s+citad[oa]|queda\s+citad[oa]|puede\s+(?:reclamar|apelar|pagar|solicitar|presentar|interponer|impugnar|deducir)|podra\s+(?:reclamar|apelar|pagar|solicitar|presentar|interponer|impugnar|deducir))\b/;
const SI_NO = new RegExp([
    /\bde\s+lo\s+contrario|\ben\s+caso\s+(?:contrario|de\s+(?:no|incumplimiento|inasistencia|que\s+(?:no|se\s+(?:viol|incumpl))))/, /\bsi\s+(?:usted\s+|ud\.?\s+)?no\s(?!(?:se\s+)?(?:esta\w*|encuentra|estuviere)\s+(?:de\s+acuerdo|conforme)|comparte|entiende|corresponde|conoce|es\s+usted|desea|quiere)/,
    /\bde\s+no\s+(?:\w+(?:r|rse|rlo|rla)\b|haber|existir|mediar)/, /\b(?:bajo|con|el)\s+apercibimiento|\bso\s+pena|\bapercib(?:id[oa]|ese)/, /\bsi\s+(?:\w+\s+){1,4}no\s+(?:diere|cumpl|pag|present|concurr|compar|respond|hicier)\w*/, /\bsujet[oa]s?\s+a\s+(?:sancion|multa)|\bmerito\s+ejecutivo|\bse\s+procedera\s+a[l]?\s+(?:\w+\s+){0,4}?(?:dictar|clausurar|cobr|giro|girar|desaloj|cort|embarg|remat|expuls)\w*|\bimpedira\s+(?:obtener|renovar)|\bno\s+podra[sn]?\s+(?:acompanar|presentar|rendir|participar|postular|renovar)|\bse\s+rechazara/, /\bpor\s+el\s+(?:solo\s+)?(?:ministerio\s+de\s+la\s+ley|hecho\s+de\s+no)/,
    /\b(?:transcurrido|vencido|cumplido|expirado)\s+(?:dicho|ese|este|el)\s+(?:plazo|termino)/, /\bla\s+falta\s+de\s+(?:pago|respuesta|comparecencia|presentacion)|\bel\s+(?:no\s+pago|incumplimiento|retardo|atraso)|\bla\s+(?:no\s+(?:presentacion|comparecencia|concurrencia)|inasistencia)|\ben\s+rebeldia|\ba\s+menos\s+que|\bdara\s+(?:lugar|derecho)\s+a/,
    // Lo que pasa, dicho de frente: multa, corte, pérdida de un derecho, fuerza pública.
    /\bse\s+(?:le\s+)?(?:sancionara|cobrara|aplicara|cursara|impondra)n?\s+(?:con\s+)?(?:un[oa]?s?\s+|los?\s+|las?\s+)?(?:multa|interes|recargo|cargo|sancion|denuncio|reajuste)/, /\bsera[ns]?\s+(?:sancionad|multad|eliminad|excluid|rechazad|embargad|desalojad)[oa]s?/, /\b(?:multa|cargo\s+adicional|recargo)\s+por\s+(?:inasistencia|pago\s+fuera|atraso|no\b)/,
    /\bno\s+tendra[ns]?\s+derecho|\bperder(?:a|as|an)\s+(?:el|la|su|tu|todo)|\bcaducar(?:a|an)|\bquedar(?:a|as|an)\s+(?:sin\s+efecto|fuera|excluid|eliminad|nul)/, /\bse\s+(?:entendera|tendra)\s+por\s+(?:desistid|no\s+present|abandonad|renunciad|aceptad)|\babandono\s+del\s+procedimiento|\bafectandole/,
    /\bfuerza\s+publica|\bembargo\s+(?:de|o|y)\b|\bse\s+(?:suspendera|cortara)\b|\bcorte\s+(?:a\s+partir|del?\s+(?:suministro|servicio))/, /\bse\s+originaran\s+intereses|\bnuevamente\s+a\s+clausurar/,
].map((r) => r.source).join("|"));
const CITA = /\b(?:audiencia|citad[oa]|citacion|cita\b|compar(?:ecer|ezca|ecencia)|presentarse|acudir|concurrir|asistir|reunion|entrevista|remate|visita|fiscalizacion|comparendo|hora\s+medica|control)\b/;
/** Lo que hace de una fecha un límite. */
const LIMITE = /(?:\bhasta(?:\s+el)?(?:\s+dia)?|\b(?:hasta|antes\s+de)\s+las?\s+[\d:.]+\s*(?:hrs?\.?|horas)?\s*,?\s*del?(?:\s+dia)?|\ba\s+mas\s+tardar(?:\s+el)?(?:\s+dia)?|\bantes\s+del?(?:\s+dia)?|\bvenc(?:e|en|era|eran|imiento|iendo)\b[^.;\d]{0,40}|\bfecha\s+(?:limite|tope|maxima|de\s+(?:pago|vencimiento|corte|audiencia))\b[^.;\d]{0,30}|\bplazo\b[^.;\d]{0,60}|\btope\b[^.;\d]{0,20}|\bultimo\s+dia\b[^.;\d]{0,30}|\b(?:corte|suspension|desconexion|desalojo|lanzamiento|retiro)\b[^.;\d]{0,40}|\bpara(?:\s+el)?(?:\s+(?:proximo\s+)?dia)?|\bpag(?:ar|uese|ue)\b[^.;\d]{0,25}|\b(?:para|en|fija|fijase|senalase|citese)\b[^.;\d]{0,40}\b(?:audiencia|dia|fecha)\b[^.;\d]{0,40}|\bel\s+(?:proximo\s+)?(?:dia\s+)?|\bdel\s+dia)\s*[:\-–]?\s*$/;
const FECHA_PASADA = /(?:\bde\s+fecha|\bcon\s+fecha(?:\s+de(?:\s+corte)?)?(?:\s+el)?|\bfechad[oa](?:\s+el)?|\b(?:ley|decreto|resolucion|oficio|ordinario|d\.?f\.?l\.?|d\.?s\.?|sentencia|contrato|escritura|formulario|folio|acta|rol|rit|factura|boleta|cartola|causa)\b[^.;]{0,40}\b(?:de|del)(?:\s+dia)?(?:\s+fecha)?|\bnacid[oa]\s+el|\bdesde\s+el(?:\s+dia)?|\bemi(?:tid[oa]|sion)\b[^.;\d]{0,20}|\bpublicad[oa]\b[^.;\d]{0,40}|\b(?:suscrit|firmad|celebrad|ingresad|recibid|recepcionad|notificad|realizad|cursad|presentad|otorgad|iniciad|dictad)[oa]\b[^.;\d]{0,40})\s*[:\-–]?\s*$/;

/** «Del 4 al 15 de enero», «entre el 4 y el 29»: el límite es el segundo día. */
const RANGO = /\b(?:desde|del|entre)\s+(?:el\s+)?(?:dia\s+)?(?:(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)\s+)?\d[^.;]{0,30}\b(?:al?|hasta(?:\s+el)?|y(?:\s+el)?)(?:\s+dia)?\s*$/;
/** Lo único que vuelve fecha a «15/01». */
const LIMITE_FIRME = /\b(?:hasta(?:\s+el)?|antes\s+del?|a\s+mas\s+tardar(?:\s+el)?|venc\w*(?:\s+el)?|fecha\s+limite)(?:\s+dia)?\s*[:\-–]?\s*$/;
/** «Vencimiento» en un renglón y la fecha sola en el siguiente, como en las boletas. */
const ROTULO = /\b(?:venc\w*|fecha\s+limite|pag(?:ar|ue|o)\s+hasta|ultimo\s+dia|plazo)\b[^.;\d]{0,30}$/;
const HORA = /(?:a\s+las?|,|\b)\s*(\d{1,2})[:.](\d{2})\s*(?:hrs?\.?|horas|h\b)?|\ba\s+las?\s+(\d{1,2})\s*(?:hrs?\.?|horas)/;

function pegar(p: string, q: Tramo, f: Tramo): Tramo { return { de: f.de + q.de, a: f.de + q.a }; }

/** El día en que está fechada la carta: la primera fecha del encabezado («Santiago, 3 de diciembre de 2026», «Fecha: 03/12/2026»). */
function fechaDeLaCarta(p: string): Hallada | null {
    for (const f of fechasEn(p)) {
        if (!f.anio) continue;
        const antes = p.slice(Math.max(0, f.de - 48), f.de);
        if (/\bvenc|limite|tope|hasta|plazo|audiencia|ley|decreto|\bantes\b|ultimo|citad|\bpag/.test(antes.slice(-30))) continue;
        // «Santiago, 3 de diciembre de 2026» o la fecha sola en su renglón. Una fecha en medio de una frase no es la de la carta.
        if ((/(?:^|\n)\s*(?:en\s+)?(?:[a-zñ .]{2,32},\s*)?(?:a\s+)?$/.test(antes) && /^\s*(?:[.,;]|\n|$)/.test(p.slice(f.a))) || /\bfecha(?:\s+de\s+(?:emision|la\s+carta|envio))?\s*[:\-–]?\s*$/.test(antes)) return f;
    }
    return null;
}

const enISO = (a: number, m: number, d: number) => `${a}-${dos(m)}-${dos(d)}`;

/** El año que deja esa fecha más cerca de otra: «hasta el 15 de enero» leído en diciembre es el enero que viene. */
function anioCercano(x: Hallada, cerca: string): number {
    const a = +cerca.slice(0, 4), lejos = (y: number) => Math.abs(Date.parse(enISO(y, x.mes, x.dia)) - Date.parse(cerca)); return [a - 1, a, a + 1].sort((u, v) => lejos(u) - lejos(v))[0]!;
}

function plazosDe(p: string, f: Tramo, carta: Hallada | null, cerca: string): Plazo[] {
    const t = p.slice(f.de, f.a), sale: Plazo[] = [], renglonAntes = p.slice(Math.max(0, f.de - 70), f.de).trimEnd().split("\n").at(-1) ?? "";
    const desdeDe = (sigue: string): Desde => {
        const m = /\b(?:desde|a\s+contar\s+de|a\s+partir\s+de|contad[oa]s?\s+(?:desde|de|a\s+partir\s+de|a\s+contar\s+de)|siguientes?\s+a|posteriores\s+a)\s*(?:l\b|la\b|el\b|su\b|que\b|los\b|las\b)?\s*([^.;,]{0,70})/.exec(sigue.slice(0, 130)), que = m?.[1]?.trim() ?? "";
        if (!m || !que || /^(?:fecha|dia|dias?\s+siguientes?)$/.test(que)) return "aviso";
        if (/\b(?:fecha\s+de\s+(?:emision|envio|esta|la\s+presente)|emision|envio|despacho|esta\s+fecha|hoy)\b/.test(que)) return "carta";
        // Si la carta nombra desde qué se cuenta y no es el aviso, no se supone nada: se dice que corre desde otra cosa.
        if (/\b(?:reclamo|solicitud|postulacion|despido|separacion|audiencia|vencimiento|publicacion)\b/.test(que) && !/^(?:la\s+)?(?:notificacion|recepcion\s+de\s+(?:est|la\s+present))/.test(que)) return "otro";
        return /\b(?:notific|recepcion|recib|aviso|comunicacion|conocimiento|presente|esta\b|carta|requerimiento|citacion|resolucion|practicad|lleg)/.test(que) ? "aviso" : "otro";
    };
    const diasDe = (sigue: string): Dias => {
        const m = /^[\s,(]*(?:\w+\s+){0,2}?(habil|corrido|calendario)/.exec(sigue.slice(0, 40));
        return m ? (m[1] === "habil" ? "habiles" : "corridos") : null;
    };
    for (const q of cantidades(t)) {
        if (q.unidad === "minuto" || q.unidad === "por ciento" || q.unidad === "uf") continue;
        const antes = t.slice(Math.max(0, q.de - 110), q.de), sigue = t.slice(q.a);
        const atras = HACIA_ATRAS.antes.test(antes) || (HACIA_ATRAS.sigue.test(sigue) && /\b(?:con|hasta|menos|minim[oa]|dentro)\b[^.;\d]{0,30}$/.test(antes));
        if (!atras && (NO_ANTES.test(antes) || NO_DESPUES.test(sigue) || (DURA.test(antes) && DURABLE.test(t)))) continue;
        if (!atras && !ABRE.test(antes) && !CIERRA.test(sigue) && !(!antes.trim() && ROTULO.test(renglonAntes))) continue;
        sale.push({ clase: "contado", ...pegar(t, q, f), frase: f, quien: deQuien(t, q.de), cantidad: q.valor, unidad: q.unidad, dias: diasDe(sigue), desde: atras ? "otro" : desdeDe(sigue), antes: atras });
    }
    for (const m of t.matchAll(new RegExp(String.raw`\b(?:dentro\s+del?|hasta\s+el|al|en\s+el|a\s+mas\s+tardar\s+(?:al|el))\s+(${ORDINALES})\s+(?:dia|(?=habil))`, "g"))) {
        const sigue = t.slice(m.index + m[0].length); if (/^\s*(?:habil\s+)?del?\s+(?:cada\s+)?mes/.test(sigue)) continue;
        sale.push({ clase: "contado", ...pegar(t, { de: m.index, a: m.index + m[0].length }, f), frase: f, quien: deQuien(t, m.index), cantidad: ORDINAL[m[1]!]!, unidad: "dia", dias: diasDe(sigue), desde: desdeDe(sigue), antes: false });
    }
    for (const m of t.matchAll(/\b(?:a\s+mas\s+tardar(?:\s+(?:el|al))?|dentro\s+del|hasta\s+el)\s+dia\s+(habil\s+)?(?:inmediatamente\s+)?siguiente(\s+habil)?/g)) {
        const sigue = t.slice(m.index + m[0].length), que = /^\s+(?:a|de)l?\b/.test(sigue) ? desdeDe(` siguiente${sigue.replace(/^\s+del?\b/, " a")}`) : "aviso";
        sale.push({ clase: "contado", ...pegar(t, { de: m.index, a: m.index + m[0].length }, f), frase: f, quien: deQuien(t, m.index), cantidad: 1, unidad: "dia", dias: m[1] || m[2] ? "habiles" : null, desde: que, antes: false });
    }
    for (const m of t.matchAll(/\bdia\s+(habil\s+)?(?:inmediatamente\s+)?(?:anterior|previo)\s+al?\b/g)) sale.push({ clase: "contado", ...pegar(t, { de: m.index, a: m.index + m[0].length }, f), frase: f, quien: deQuien(t, m.index), cantidad: 1, unidad: "dia", dias: m[1] ? "habiles" : null, desde: "otro", antes: true });
    for (const x of fechasEn(t)) {
        const lugar = pegar(t, x, f); if (carta && lugar.de === carta.de) continue;
        const antes = t.slice(Math.max(0, x.de - 90), x.de), rotulado = !antes.trim() && ROTULO.test(renglonAntes), rango = RANGO.test(antes); if (x.corta && !LIMITE_FIRME.test(antes) && !rotulado) continue;
        if (!rotulado && !rango && (FECHA_PASADA.test(antes) || (!LIMITE.test(antes) && !(CITA.test(t) && /\b(?:dia|fecha)\b[^\d]{0,20}$/.test(antes))))) continue;
        // Sin año: el que sigue a la fecha de la carta o, si tampoco la trae, el que queda más cerca.
        const anio = x.anio ?? (carta ? carta.anio! + (carta.mes * 100 + carta.dia > x.mes * 100 + x.dia ? 1 : 0) : anioCercano(x, cerca));
        const fecha = enISO(anio, x.mes, x.dia); if (carta && fecha < enISO(carta.anio!, carta.mes, carta.dia)) continue;
        const h = HORA.exec(t.slice(x.a, x.a + 60)), cita = !rango && CITA.test(t) && !/\b(?:hasta|antes\s+del?|a\s+mas\s+tardar)\b[^.;\d]{0,20}$/.test(antes);
        sale.push({ clase: "fecha", ...lugar, frase: rotulado ? { de: f.de - p.slice(0, f.de).length + p.slice(0, f.de).trimEnd().length - renglonAntes.length, a: f.a } : f, quien: deQuien(t, x.de), fecha, hora: h ? `${dos(+(h[1] ?? h[3])!)}:${h[2] ?? "00"}` : null, cita, sinAnio: !x.anio && !carta });
    }
    return sale;
}

const MONTO = /(us\$|usd|\$)\s?(\d{1,3}(?:[.\s]\d{3})+|\d+)(?:,(\d{1,2}))?|(?<!\d)(?<!\d\.)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,6}))?\s*(?:\([^)]{1,60}\)\s*)?(u\.?\s?f\.?\b|unidad(?:es)?\s+de\s+fomento|u\.?\s?t\.?\s?m\.?\b|unidad(?:es)?\s+tributarias?\s+mensual(?:es)?|pesos\b)/g;
const DE_QUE: [string, RegExp][] = [
    ["Total a pagar", /total\s+a\s+pagar|monto\s+total|total\s+(?:adeudado|deuda|general)|\btotal\b/], ["Multa", /multa|sancion/], ["Intereses", /interes(?:es)?/], ["Reajuste", /reajuste/], ["Deuda", /deuda|adeuda|impag|moros|saldo\s+(?:insoluto|pendiente)|capital/],
    ["Cuota", /cuota|dividendo/], ["Arriendo", /arriendo|renta\s+mensual|canon/], ["Garantía", /garantia/], ["Honorarios", /honorarios|cobranza/], ["Costas", /costas/], ["Abono", /abono|pie\b/], ["Precio del plan", /precio\s+(?:base|del\s+plan|final)|cotizacion/], ["Descuento", /descuento|rebaja|condonacion/], ["Devolución", /devoluci|reembols|a\s+su\s+favor/],
];
function montosDe(p: string, fs: Tramo[]): Monto[] {
    const sale: Monto[] = [];
    for (const f of fs) for (const m of p.slice(f.de, f.a).matchAll(MONTO)) {
        const enPesos = m[1] !== undefined, entero = (enPesos ? m[2]! : m[4]!).replace(/[.\s]/g, ""), dec = enPesos ? m[3] : m[5], valor = Number(dec ? `${entero}.${dec}` : entero); if (!valor) continue;
        const u = m[6]?.replace(/[.\s]/g, "") ?? "", moneda = enPesos ? (m[1] === "$" ? "$" : "US$") : /^(?:ut|unidad(?:es)?tribut)/.test(u) ? "UTM" : /^(?:uf|unidad)/.test(u) ? "UF" : "$";
        const de = f.de + m.index, linea = p.slice(Math.max(f.de, de - 90), de), cerca = DE_QUE.map(([n, r]) => { let u2 = -1; for (const x of linea.matchAll(new RegExp(r.source, "g"))) u2 = x.index; return [n, u2] as const; }).filter(([, i]) => i >= 0).sort((a, b) => b[1] - a[1])[0];
        sale.push({ de, a: de + m[0].trimEnd().length, frase: f, valor, moneda, de_que: cerca?.[0] ?? DE_QUE.find(([, r]) => r.test(p.slice(f.de, f.a)))?.[0] ?? "Monto" });
    }
    return sale;
}

function contactosDe(t: string): Contacto[] {
    const sale: Contacto[] = [], poner = (clase: Contacto["clase"], r: RegExp) => { for (const m of t.matchAll(r)) { const valor = m[0].replace(/[.,;)]+$/, ""); if (!sale.some((c) => c.valor === valor || (m.index >= c.de && m.index < c.a))) sale.push({ clase, valor, de: m.index, a: m.index + valor.length }); } };
    poner("correo", /(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g);
    poner("web", /\b(?:https?:\/\/|www\.)[^\s<>()]+/g);
    poner("telefono", /(?<![\d.$-])(?:\+?56[\s-]?)?(?:\(?[29]\)?[\s-]?\d{4}[\s-]?\d{4}|600[\s-]?\d{3}[\s-]?\d{4}|800[\s-]?\d{3}[\s-]?\d{3})(?![\d.-]\d)/g);
    return sale.sort((a, b) => a.de - b.de);
}

/** `hoy` solo se usa si la carta trae fechas sin año y ninguna otra que oriente. */
export function leerCarta(original: string, hoy = new Date().toISOString().slice(0, 10)): Leida {
    const texto = parrafos(original.normalize("NFC")), p = plano(texto), carta = fechaDeLaCarta(p);
    const fs = frases(texto).flatMap((f) => { // Cada renglón suelto (una tabla, un encabezado) es su propia frase.
        const sale: Tramo[] = []; let de = f.de; for (const m of texto.slice(f.de, f.a).matchAll(/\n+/g)) { sale.push({ de, a: f.de + m.index }); de = f.de + m.index + m[0].length; } return [...sale, { de, a: f.a }];
    }).map((f) => { let { de, a } = f; while (de < a && /\s/.test(texto[de]!)) de++; while (a > de && /\s/.test(texto[a - 1]!)) a--; return { de, a }; }).filter((f) => f.a - f.de > 3);
    const conAnio = fechasEn(p).filter((x) => x.anio).map((x) => enISO(x.anio!, x.mes, x.dia)).filter((x) => x <= hoy).sort().at(-1), plazos = fs.flatMap((f) => plazosDe(p, f, carta, conAnio ?? hoy));
    return {
        texto, fecha: carta ? enISO(carta.anio!, carta.mes, carta.dia) : null, plazos, montos: montosDe(p, fs), contactos: contactosDe(texto),
        pedidos: fs.filter((f) => { const t = p.slice(f.de, f.a); return PEDIDO.test(t) && !(new RegExp(ELLOS.source).test(t) && !/\busted|\bud\b/.test(t)); }), siNo: fs.filter((f) => SI_NO.test(p.slice(f.de, f.a))),
    };
}
