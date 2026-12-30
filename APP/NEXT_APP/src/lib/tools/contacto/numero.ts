/**
 * Qué se sabe de un número de teléfono con solo mirarlo: el país y, si es chileno, para qué reservó la norma su comienzo. Nunca de quién es.
 * Bloques: Resolución Exenta 1.319 de 2004 de la SUBTEL, texto vigente desde el 05-06-2026 (bcn.cl/leychile, norma 231185).
 * Códigos de país y zonas: libphonenumber (Google, Apache 2.0).
 */
const PAISES = "20EG 211SS 212MA 213DZ 216TN 218LY 220GM 221SN 222MR 223ML 224GN 225CI 226BF 227NE 228TG 229BJ 230MU 231LR 232SL 233GH 234NG 235TD 236CF 237CM 238CV 239ST 240GQ 241GA 242CG 243CD 244AO 245GW 246IO 247AC 248SC 249SD 250RW 251ET 252SO 253DJ 254KE 255TZ 256UG 257BI 258MZ 260ZM 261MG 262RE 263ZW 264NA 265MW 266LS 267BW 268SZ 269KM 27ZA 290SH 291ER 297AW 298FO 299GL 30GR 31NL 32BE 33FR 34ES 350GI 351PT 352LU 353IE 354IS 355AL 356MT 357CY 358FI 359BG 36HU 370LT 371LV 372EE 373MD 374AM 375BY 376AD 377MC 378SM 380UA 381RS 382ME 383XK 385HR 386SI 387BA 389MK 39IT 40RO 41CH 420CZ 421SK 423LI 43AT 44GB 45DK 46SE 47NO 48PL 49DE 500FK 501BZ 502GT 503SV 504HN 505NI 506CR 507PA 508PM 509HT 51PE 52MX 53CU 54AR 55BR 56CL 57CO 58VE 590GP 591BO 592GY 593EC 594GF 595PY 596MQ 597SR 598UY 599CW 60MY 61AU 62ID 63PH 64NZ 65SG 66TH 670TL 672NF 673BN 674NR 675PG 676TO 677SB 678VU 679FJ 680PW 681WF 682CK 683NU 685WS 686KI 687NC 688TV 689PF 690TK 691FM 692MH 7RU 81JP 82KR 84VN 850KP 852HK 853MO 855KH 856LA 86CN 880BD 886TW 90TR 91IN 92PK 93AF 94LK 95MM 960MV 961LB 962JO 963SY 964IQ 965KW 966SA 967YE 968OM 970PS 971AE 972IL 973BH 974QA 975BT 976MN 977NP 98IR 992TJ 993TM 994AZ 995GE 996KG 998UZ";
const CODIGOS = new Map(PAISES.split(" ").map((x) => [x.slice(0, -2), x.slice(-2)]));
const ZONAS: Record<string, string> = { 2: "Santiago", 32: "Valparaíso", 33: "Quillota", 34: "San Felipe", 35: "San Antonio", 41: "Concepción", 42: "Chillán", 43: "Los Ángeles", 45: "Temuco", 51: "La Serena", 52: "Copiapó", 53: "Ovalle", 55: "Antofagasta", 57: "Iquique", 58: "Arica", 61: "Punta Arenas", 63: "Valdivia", 64: "Osorno", 65: "Puerto Montt", 67: "Coyhaique", 68: "Puerto Aysén", 71: "Talca", 72: "Rancagua", 73: "Linares", 75: "Curicó" };
/** 270 días después de publicada la Resolución 1.031 (05-06-2026). */
const ESTADO_DESDE = Date.UTC(2027, 2, 2);

export type Bloque = "600" | "809" | "702" | "800" | "700" | "300" | "internet" | "celular" | "zona" | "ip" | "corto" | "extranjero" | "raro";
export interface Numero { bloque: Bloque; /** Como se escribe. */ escrito: string; titulo: string; detalle: string; /** Código de dos letras. */ pais?: string }

const junta = (d: string, ...n: number[]) => { let i = 0; const s = n.map((k) => d.slice(i, (i += k))); if (i < d.length) s.push(d.slice(i)); return s.filter(Boolean).join(" "); };
function chileno(d: string, hoy: number): Numero | null {
    const b = (bloque: Bloque, escrito: string, titulo: string, detalle: string): Numero => ({ bloque, escrito, titulo, detalle, pais: "CL" });
    if (/^600\d{6,7}$/.test(d)) return b("600", junta(d, 3, 3), "Alguien con quien tienes un contrato o un trámite", "El 600 es para llamadas y mensajes masivos ligados a algo que pediste o contrataste. No se puede usar para ofrecerte otra cosa.");
    if (/^809\d{6}$/.test(d)) return b("809", junta(d, 3, 3), "Publicidad que no pediste", "Las llamadas y mensajes masivos no solicitados tienen que salir de un 809. Si no te interesan, bloquea todo lo que empiece así.");
    if (/^702\d{7}$/.test(d)) return b("702", junta(d, 3, 3), hoy >= ESTADO_DESDE ? "Un organismo del Estado" : "Reservado para el Estado, desde el 2 de marzo de 2027", hoy >= ESTADO_DESDE ? "El 702 es para las llamadas y mensajes masivos de los servicios públicos." : "Antes de esa fecha ningún servicio público está obligado a usarlo.");
    if (/^800\d{6}$/.test(d)) return b("800", junta(d, 3, 3), "Un número gratis para quien llama", "La cuenta la paga quien recibe la llamada: es un número para llamar, no uno desde el que te llamen.");
    if (/^700\d{4}$/.test(d)) return b("700", junta(d, 3), "Un servicio de información o entretención", "Este bloque incluye los servicios solo para adultos. Pregunta cuánto cobra antes de llamar.");
    if (/^300\d{4}$/.test(d)) return b("300", junta(d, 3), "Un servicio de mensajes de voz", "Es el bloque de los buzones de voz.");
    if (/^60[69]\d{7}$/.test(d)) return b("internet", junta(d, 3, 3), "Una conexión a internet por teléfono", "Es un bloque para que se conecten equipos, no para llamar a personas.");
    if (/^9\d{8}$/.test(d)) return b("celular", junta(d, 1, 4), "Un celular chileno", "No dice de qué compañía es: al cambiarse de empresa se conserva el número.");
    if (/^44\d{7}$/.test(d)) return b("ip", junta(d, 2, 3), "Un teléfono por internet, en Chile", "No está amarrado a una ciudad.");
    const zona = /^2\d{8}$/.test(d) ? "2" : /^[3-7]\d{8}$/.test(d) ? d.slice(0, 2) : "";
    if (ZONAS[zona]) return b("zona", zona === "2" ? junta(d, 1, 4) : junta(d, 2, 3), `Un teléfono de la zona de ${ZONAS[zona]}`, "Es un teléfono fijo, o un celular que se quedó con un número de fijo.");
    return null;
}
const nada = (escrito: string, titulo: string, detalle: string): Numero => ({ bloque: "raro", escrito, titulo, detalle });

/** `null` si el texto no parece un teléfono. */
export function leeNumero(texto: string, hoy = Date.now()): Numero | null {
    const t = texto.trim().replace(/^(tel|sms|whatsapp):/i, ""); if (/^\d{1,3}(\.\d{1,3}){3}$/.test(t) || !/^[(]?[+]?[\s(]*\d[\d\s().\-/]*$/.test(t)) return null;
    let d = t.replace(/\D/g, ""), afuera = t.startsWith("+") || t.startsWith("(+"); if (d.length < 3 || d.length > 17) return null;
    if (!afuera && d.startsWith("00")) { d = d.slice(2); afuera = true; }
    if (!afuera && d.length <= 5) return { bloque: "corto", escrito: d, titulo: "Un número corto", detalle: "Los de ayuda, como el 131 o el 133, son de tres o cuatro cifras y se marcan tal cual." };
    if (!afuera) { const c = chileno(d, hoy) ?? chileno(d.replace(/^0/, ""), hoy); if (c) return c; }
    if (d.startsWith("56") && (afuera || d.length >= 9)) { const c = chileno(d.slice(2), hoy); if (c) return { ...c, escrito: `+56 ${c.escrito}` }; if (afuera) return nada(`+56 ${d.slice(2)}`, "No calza con ningún número chileno", `Un celular o un fijo tienen 9 cifras después del 56; este tiene ${d.length - 2}.`); }
    if (afuera) {
        if (d.startsWith("1") && d.length === 11) return { bloque: "extranjero", escrito: `+1 ${junta(d.slice(1), 3, 3)}`, titulo: "Un número de Estados Unidos, Canadá o el Caribe", detalle: "Comparten el código 1." };
        for (const n of [3, 2, 1]) { const p = CODIGOS.get(d.slice(0, n)); if (p) return { bloque: "extranjero", pais: p, escrito: `+${d.slice(0, n)} ${d.slice(n)}`, titulo: "", detalle: "" }; }
        return nada(`+${d}`, "Ese código de país no existe", "Los números que aparecen en la pantalla se pueden falsificar.");
    }
    return nada(d, "No calza con ningún número chileno", d.length === 8 ? "Le falta una cifra: un celular lleva un 9 adelante, y un fijo, el código de su zona." : `Un celular o un fijo tienen 9 cifras; este tiene ${d.length}.`);
}
