/**
 * Preguntas sacadas de los apuntes de alguien: una frase tal como está escrita, con lo importante tapado. No hay modelo de lenguaje a propósito:
 * tapar una palabra de una frase real no puede inventar nada; a lo más, la pregunta no sirve y se bota.
 * Tapar cualquier palabra rara de la frase también se probó: la mitad de las veces cabían varias respuestas. Por eso solo se proponen definiciones, nombres y años.
 */
import { frases, limpio, parrafos } from "@/modules/ia/subraya/pasajes";

export type Tipo = "definicion" | "nombre" | "cifra" | "propia";
/** `de` y `a` marcan lo tapado sobre `frase`. */
export interface Pregunta { frase: string; de: number; a: number; tipo: Tipo; puntaje: number }

export const llano = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u0302\u0304-\u036f]/g, "").normalize("NFC");
const singular = (p: string) => (/[^aeiou]es$/.test(p) ? p.slice(0, -2) : p.replace(/s$/, ""));
/** Uno más de una fila de nombres («Ceres, Makemake, Eris»): caben los otros igual de bien. */
const EN_FILA = /\p{Lu}\p{L}+\)?,\s(?:[yeo]\s)?§|§,\s(?:[yeo]\s)?\p{Lu}/u;
/** Un nombre se pregunta solo si la frase dice qué hizo («…descrita por William Harvey», «Mendeléyev publicó…») o si le dio el nombre a algo («aparato de Golgi»). Los lugares y nombres al paso no enseñan nada. */
const HIZO = "(?:public|descri(?:b|p)|propus|propon|formul|descubr|invent|demostr|desarroll|fund|escrib|escri[bt]|introduj|present|defin|acuñ|cre|calcul|observ|plante|dirig|gobern|proclam|firm|orden|constru|dise[ñn]|pint|compus|derrot|venc|conquist|un(?:i|ific)|abol|inici|lider|encabez|postul|enunci|identific|aisl|sintetiz|clasific|orden|patent)";
const DE_QUIEN = new RegExp(`(?:${HIZO}\\p{Ll}*(?:\\s+\\p{Ll}+){0,5}\\s+(?:por|a)\\s+(?:(?:el|la|los)\\s+(?:\\p{Ll}+\\s+){1,4})?|\\bobra (?:del?|de la)\\s+(?:\\p{Ll}+\\s+){0,3})$`, "iu"), HACE = new RegExp(`^(?:,[^,.]{3,60},)?\\s+(?:lo\\s|la\\s)?(?:fue\\s+(?:el|la|quien)|${HIZO}(?:[óo]|io|ió|eron|aron|ieron)(?!\\p{L}))`, "iu");
const OFICIO = "(?:qu[íi]mic|f[íi]sic|m[ée]dic|matem[áa]tic|fil[óo]sof|bi[óo]log|ge[óo]log|astr[óo]nom|ingenier|inventor|naturalista|bot[áa]nic|psic[óo]log|economista|jurista|soci[óo]log|ling[üu]ista|cient[íi]fic|investigador|escritor|poeta|novelista|dramaturg|pintor|escultor|arquitect|compositor|m[úu]sic|general|almirante|coronel|capit[áa]n|rey|reina|emperador|emperatriz|presidente|presidenta|papa|cosmonauta|astronauta|navegante|explorador|conquistador|cronista|cr[íi]tic|historiador|monje|cacique|toqui)(?:a|o|as|os)?";
/** «El químico alemán August Kekulé…», «Hugo Ball, poeta alemán, …»: la frase dice quién es. */
const QUIEN_ES = new RegExp(`\\b${OFICIO}(?:\\s+\\p{Ll}+){0,2}\\s+$`, "iu"), QUE_ES = new RegExp(`^,\\s+(?:(?:un|una|el|la)\\s+)?${OFICIO}(?!\\p{L})`, "iu");
/** Un documento, una batalla o un acuerdo con nombre propio. */
const HECHO = /^(?:Edictos?|Tratados?|C[óo]digo|Capitulaciones|Batalla|Pacto|Declaraci[óo]n|Paz|Acuerdos?|Concilio|Carta|Bula|Juramento)\s+(?:de|del|sobre)\s/;
const EPONIMO = /\b(?:ley(?:es)?|teoremas?|escala|aparato|c[ée]lulas|islotes|enfermedad|s[íi]ndrome|batalla|tratado|paz|principio|efecto|distribuci[óo]n|constante|n[úu]mero|c[óo]digo|plan|ciclo|m[ée]todo|plexo|c[áa]psula|asa|trompas?|regla|ecuaci[óo]n|tri[áa]ngulo|diagrama|pir[áa]mide|bah[íi]a|movimiento|modelo|reacci[óo]n|bacilo|corp[úu]sculos?|n[óo]dulos?|conductos?|v[áa]lvulas?|haz|fibras|puente|principios|postulados?)\s+(?:sismol[óo]gica\s+)?de(?:l| la)?\s+$/iu;

/** Parte apoyada en lo que venía antes: sola no se entiende. */
const CUELGA = /^(?:[eé]st[eao]s?|[eé]s[eao]s?|cuanto|aquel(?:l[ao]s?)?|ell[ao]s?|él|ello|su|sus|dich[ao]s?|tal(?:es)?|as[ií]|adem[áa]s|tambi[ée]n|tampoco|pero|sin embargo|no obstante|por (?:ello|eso|esto|es[ea]|est[ea]|tanto|lo tanto|consiguiente|otr[ao]|su)|en (?:est[eao]s?|es[eao]s?|dich[ao]s?|cambio|consecuencia|su|ambos|otras)|a (?:su|est[eao]s?|es[eao]s?|pesar)|de (?:est[eao]s?|es[eao]s?|ah[ií]|hecho|igual|la misma)|con (?:est[eao]s?|es[eao]s?|ello|todo)|para (?:ello|est[eao]|es[eao])|desde (?:entonces|est[eao]s?)|entonces|luego|aqu[ií]|ah[ií]|all[ií]|ambos|ambas|otr[ao]s?|algun[ao]s?|much[ao]s?|vari[ao]s|la misma|el mismo|los mismos|las mismas|lo (?:anterior|mismo|que)|y|o|e|ni|es decir|o sea|por ejemplo|al (?:mismo|contrario)|un ejemplo|finalmente|posteriormente|m[áa]s (?:tarde|adelante)|despu[ée]s|antes|cuando|aunque|mientras|debido|gracias|seg[úu]n (?:est[eao]|es[eao])|la (?:primera|segunda|tercera|última|siguiente)|el (?:primero?|segundo|tercero?|último|siguiente)|se)(?!\p{L})/iu;
const APUNTA = /\b(?:v[ée]ase|ver (?:figura|tabla|cap)|figura \d|tabla \d|et al\b|isbn|doi\b|https?:|www\.|op\. cit|siguientes?:)|:\s*$/i;

/** «Permite al riñón…», «Confirma las teorías…»: el sujeto quedó en la frase de antes. */
const SIN_SUJETO = /^\p{Lu}\p{Ll}*(?:[ae]n?|ó|aron|ieron|ía|aba)\s+(?:el|la|los|las|un|una|a|al|que|como|en|por)\s/u;
/** «Fue descubierto por…», «Son las primeras que…»: no dice de quién se habla. */
const EMPIEZA_EN_VERBO = /^(?:es|son|era|eran|fue|fueron|será|serán|está|están|estaba|ha|han|había|habían|debe|deben|tiene|tienen|tenía|tuvo|puede|pueden|suele|suelen|consiste|consisten|sucede|ocurre|permite|permiten|se|no solo|poco|lo|le|les|los? dos|los tres|las dos|las tres|ambos|ambas|posterior(?:es)?|al final)[\s:]/i;
/** Hablan de algo que se dijo antes: «este modelo», «tales fuerzas», «ambos vientos», «ellos obtienen», «como se ha visto». */
const APUNTA_ATRAS = /(?<!\p{L})(?:est[eao]s?|es[ao]s?|ese|aquell?[ao]s?|aquel|dich[ao]s?|tal(?:es)?(?! como)|amb[ao]s|ellos|ellas|anterior(?:es)?|mencionad[ao]s?|dos ejemplos|en su nombre|entre sus?|\(\*\))(?!\p{L})/iu;
/** «En términos geométricos, también se conoce como…»: ¿qué cosa? */
const SIN_DECIR_QUE = /^[^,]{2,60},\s(?:tambi[ée]n\s)?(?:se\s(?:l[ao]s?\s)?(?:conocen?|denominan?|llaman?|definen?)|es|son|fue|fueron|era|eran)\s/iu;
/** «En 1979 la introdujeron…»: ¿a quién? */
const LO_HIZO = /(?<!\p{L})(?:l[aoe]s?)\s+\p{Ll}+(?:ó|aron|ieron)(?!\p{L})/u;
/** «La enfermedad avanza», «El término sirvió»: un sustantivo que solo se entiende si ya se nombró la cosa. */
const GENERICO = /^(?:[^,]{0,40},\s|A medida que )?(?:el|la|los|las)\s+(?:t[ée]rmino|palabra|enfermedad|f[óo]rmula|ecuaci[óo]n|modelo|proceso|autora?|texto|libro|obra|m[ée]todo|sistema|grupo|destrucci[óo]n|explicaci[óo]n|otr[ao]s?|figura|imagen|tabla|gr[áa]fico)(?!\s+(?:de|del|que)\s)(?!\p{L})/iu;
/** Dos frases pegadas (un título y su primera frase, casi siempre). */
const DOS = /(?<!\b\p{Lu}|\b(?:Sr|Dr|Dra|art|Art|núm|pág|etc|aprox|vs))[.!]\s+\p{Lu}/u;

export function sirve(t: string): boolean {
    const palabras = t.split(" ").length, concepto = CONCEPTO.test(t);
    if (t.length < (concepto ? 30 : 45) || t.length > 260 || palabras < (concepto ? 5 : 8)) return false;
    if (!/^[«"“]?\p{Lu}/u.test(t) || (!concepto && !/[.!»"”)]$/.test(t)) || /[?¿]/.test(t)) return false;
    if (CUELGA.test(t) || APUNTA.test(t) || SIN_SUJETO.test(t) || EMPIEZA_EN_VERBO.test(t) || APUNTA_ATRAS.test(t) || LO_HIZO.test(t) || SIN_DECIR_QUE.test(t) || GENERICO.test(t) || DOS.test(t) || /[←=<>%]\s*[("\d]|";|\);/.test(t)) return false;
    const n = (c: string) => t.split(c).length - 1;
    return n("(") === n(")") && n("«") === n("»") && n("[") === n("]") && !/\{|\\|displaystyle/.test(t);
}

/** «Mitosis: división de una célula en dos iguales», como se anota en clases. */
const CONCEPTO = /^(\p{Lu}[\p{L}\d'’-]*(?:\s+[\p{L}\d'’-]+){0,4})(?:\s*\([^)]{2,40}\))?\s*(?::|=|→|—|–)\s+(?!\d)(.{20,})$/u;

/** «Ciencias auxiliares: estadística, medicina legal y psiquiatría»: es una lista, no dice qué es la cosa. */
const esLista = (d: string) => { const l = d.replace(/[.;]$/, "").split(/,\s+|\s+(?:y|e|o)\s+/); return l.length > 1 && !/\b(?:que|cuando|donde|es|son|se)\b/i.test(d) && l.every((x) => x.split(" ").length <= 4); };
/** Lo que la frase ya regala: «Derecho constitucional: la Constitución…», «cariocinesis (del griego cario…)». En un nombre de varias palabras, la primera puede repetirse. */
function regalada(t: string, de: number, a: number, nombre: boolean): boolean {
    const raiz = (p: string) => llano(p).slice(0, 5), resto = new Set((`${t.slice(0, de)} ${t.slice(a)}`.match(/\p{L}{4,}/gu) ?? []).map(raiz)), l = t.slice(de, a).match(/\p{L}{4,}/gu) ?? [];
    return (l.length > 1 && !nombre ? l.slice(1) : l).some((p) => resto.has(raiz(p)));
}

interface Hueco { de: number; a: number; tipo: Tipo; puntaje: number }
const P = "\\p{L}[\\p{L}\\d'’-]*", DET = "(?:El|La|Los|Las|Un|Una|Unos|Unas)";
const DEFINE = new RegExp(`^(?:${DET}\\s+)?(${P}(?:\\s+(?:de|del|la|las|los|el|y|a|en)\\s+${P}|\\s+${P}){0,3}?)(?:\\s+o\\s+[^,.]{3,40}?)?(?:\\s*\\([^)]*\\)|,\\s[^,]{3,60},)?\\s+(?:(?:es|son|consisten? en|se definen? como|corresponden? a|se refieren? a)\\s+(?:un|una|unos|unas|el|la|los|las|aquell?[ao]s?|cualquier|tod[ao]s?|cada)|(?:ocurren?|suceden?|se producen?|aparecen?) cuando|sirven? para|consisten? en)\\b`, "u");
const LLAMA = new RegExp(`(?:\\bse (?:les? )?(?:llama|llaman|denominan?|conocen? como|designan? como)|\\b(?:llamad|denominad|conocid)[ao]s? como|\\b(?:llamad|denominad)[ao]s?)\\s+(?:(?:también|\\p{L}+mente)\\s+)?(?:(?:el|la|los|las|un|una)\\s+)?[«"“]?(${P}(?:\\s+(?:de|del)\\s+(?:la\\s+)?${P}|\\s+(?!(?:y|o|e|a|en|que|por|para|con|se|es|son|cuando|si|como|entre|porque|al|cuyo|cuya|donde|desde|hasta|sobre|sin|ante|tras|fue|era|está|ha)\\b)${P}){0,3})`, "gu");
const NOMBRE = /(?<![.!?]\s|^|[«"“¿¡(])\b\p{Lu}[\p{L}'’-]{2,}(?:\s+(?:de|del|de la|de los|y)\s+\p{Lu}[\p{L}'’-]+|\s+\p{Lu}[\p{L}'’-]+)*/gu;
const CIFRA = /(?<![\p{L}\d.,/-])\d{1,3}(?:[. ]\d{3})+(?:,\d+)?(?![\d\p{L}])|(?<![\p{L}\d.,/-])\d+(?:,\d+)?(?![\d\p{L}/])/gu;
const SIGLO = /\bsiglos?\s+([IVXL]{1,5})\b/gu;
const MESES = /^(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|lunes|martes|miércoles|jueves|viernes|sábado|domingo)$/i;
/** Lo que quedó tapado no es el nombre de una cosa: «Habitualmente», «Si el clasicismo», «aprendizaje no», «los contratos eran cuatro». */
const MAL_CORTADO = /(?:^|\s)(?:no|si|en|por|que|eran?|es|son|fue|cada|cuando|como|seg[úu]n|realiza|proclama|cabe|bien|tales|solo|tambi[ée]n|trabajo|efecto|letras?|aspecto|concepto|\p{L}{4,}mente)(?:\s|$)|^(?:d[ée]cada|siglos?|a[ñn]os?|tomo|observador)\b|^\p{L}+[aei]r\s/iu;
/** «…es un tema de debate», «…es una fase relativamente corta»: opina o comenta, no define. */
const COMENTA = /^.{0,60}?\b(?:es|son)\s+(?:un|una|unos|unas|el|la)\s+(?:\p{L}+\s+)?(?:temas?|aspectos?|capacidad|exclusivamente|fen[óo]meno inherente|(?:\p{L}+\s+)?(?:bastante|relativamente|muy|crucial|importante|complej[ao]|fundamental)|efectos? principal|fundamento)/iu;
/** Encabezados que no son un concepto. */
const NO_CONCEPTO = /^(?:nota|ojo|ejemplos?|importante|tarea|fecha|clase|tema|unidad|cap[ií]tulo|objetivos?|resumen|conclusi[óo]n|introducci[óo]n|bibliograf[ií]a|fuentes?|profesora?|alumn[ao]|ramo|p[áa]gina|pregunta|respuesta|recordar|son|es|incluyen?|causas?|efectos?|tipos?|partes|caracter[íi]sticas|simples?|inicio|fin|es decir|por ejemplo)$/i;
/** «La idea es una…», «El primero es el…»: tienen forma de definición y no definen nada. */
const NO_DEFINE = /\bm[áa]s\b|\b(?:que|cabe|bien|tales|solo|también|antiguamente|actualmente|principal(?:es)?|son|es)\b|^(?:primer|segund|tercer|[úu]ltim|siguiente|anterior|idea|resultado|objetivo|prop[óo]sito|fin(?:alidad)?\b|problema|causa|raz[óo]n|motivo|hecho|mayor[íi]a|mayor|menor|parte|materia|tema|caso|diferencia|ventaja|desventaja|consecuencia|efecto|ejemplo|forma|manera|funci[óo]n|importancia|clave|cuesti[óo]n|respuesta|principal|resto|m[áa]s|que|dos|tres)/i;

/** Lo que se podría tapar en una frase, sin decidir todavía. */
export function huecos(t: string): Hueco[] {
    const sale: Hueco[] = [], pon = (de: number, largo: number, tipo: Tipo, puntaje: number) => sale.push({ de, a: de + largo, tipo, puntaje });
    const k = CONCEPTO.exec(t), d = k ? null : DEFINE.exec(t);
    if (k && k[2]!.split(" ").length >= 8 && !MAL_CORTADO.test(k[1]!) && !esLista(k[2]!) && !NO_CONCEPTO.test(k[1]!) && !/^(?:De|En|A|Por|Para|Con|Sin|Si|Se|No|Y|O|Al|Del|Desde|Seg[úu]n)\b/.test(k[1]!)) pon(0, k[1]!.length, "definicion", 6);
    if (d && !MAL_CORTADO.test(d[1]!) && !COMENTA.test(t) && !NO_DEFINE.test(d[1]!) && !/\s(?:est[eoa]s?|es[eoa]s?|ell[oa]s?)$/.test(d[1]!)) pon(d.index + d[0].indexOf(d[1]!), d[1]!.length, "definicion", 5);
    for (const m of t.matchAll(LLAMA)) if (/\p{L}{5}/u.test(m[1]!) && !MAL_CORTADO.test(m[1]!)) pon(m.index + m[0].length - m[1]!.length, m[1]!.length, "definicion", 6);
    for (const m of t.matchAll(NOMBRE)) {
        const antes = t.slice(0, m.index), sigue = t.slice(m.index + m[0].length); if (MESES.test(m[0]) || EN_FILA.test(`${antes}§${sigue}`) || !/^\p{Lu}\p{Ll}{3}/u.test(m[0]) || /[-\d]$|\p{Lu}\p{Ll}+\s(?:van|von|de|da|di|del|la|le)(?:\s(?:der|den|la))?\s$/u.test(antes) || /^-/.test(sigue)) continue;
        if (EPONIMO.test(antes)) pon(m.index, m[0].length, "nombre", 4); else if (DE_QUIEN.test(antes) || HACE.test(sigue) || QUE_ES.test(sigue) || HECHO.test(m[0]) || (m[0].includes(" ") && QUIEN_ES.test(antes))) pon(m.index, m[0].length, "nombre", m[0].includes(" ") ? 4 : 3.4);
    }
    const cifras = [...t.matchAll(CIFRA)];
    for (const m of cifras) {
        const anio = /^(?:1\d{3}|20\d\d)$/.test(m[0]) && !/^\s*(?:km|m|kg|habitantes|hombres|soldados|%)/.test(t.slice(m.index + m[0].length)), sigue = t.slice(m.index + m[0].length, m.index + m[0].length + 14);
        // Un año solo vale si la frase cuenta algo que pasó; las demás cifras casi siempre son un detalle.
        if (anio && (!/\p{L}(?:ó|aron|ieron)(?!\p{L})|\bfu(?:e|eron)\b/u.test(t) || /d[ée]cadas?[^.,]*$/.test(t.slice(0, m.index)))) continue;
        if (!anio && (Number(m[0].replace(/[. ]/g, "")) < 3 || !/^\s?(?:%|°|\p{L}{2,})/u.test(sigue))) continue;
        pon(m.index, m[0].length, "cifra", (anio ? 3.2 : 2) - Math.max(0, cifras.length - 2) * 0.6);
    }
    for (const m of t.matchAll(SIGLO)) if (!/^\s(?:al?|y|o)\s/.test(t.slice(m.index + m[0].length))) pon(m.index + m[0].length - m[1]!.length, m[1]!.length, "cifra", 2.6);
    // La respuesta no puede estar escrita en otra parte de la misma frase, ni ser casi toda la frase.
    const plano = llano(t);
    return sale.filter((h) => { const r = singular(llano(t.slice(h.de, h.a))); return h.a - h.de < t.length / 3 && plano.split(r).length === 2 && !regalada(t, h.de, h.a, h.tipo === "nombre"); });
}

/** Las mejores preguntas de un texto, en el orden en que aparecen y repartidas por todo lo que se puso. */
const MINIMO = 2.2;
export function preguntas(crudo: string, cuantas = 40): Pregunta[] {
    const texto = parrafos(crudo), todas: Pregunta[] = [], vistas = new Set<string>();
    for (const f of frases(texto)) {
        const frase = limpio(texto.slice(f.de, f.a)).replace(/\s*\[\d+\]/g, ""); if (!sirve(frase) || vistas.has(frase)) continue; vistas.add(frase);
        const mejor = huecos(frase).sort((x, y) => y.puntaje - x.puntaje)[0]; if (!mejor) continue;
        const puntaje = mejor.puntaje - (frase.length > 200 ? 0.6 : 0); if (puntaje >= MINIMO) todas.push({ frase, ...mejor, puntaje });
    }
    const usos = new Map<string, number>(), cabe = (p: Pregunta) => { const k = singular(llano(p.frase.slice(p.de, p.a))), n = usos.get(k) ?? 0; if (n >= 2) return false; usos.set(k, n + 1); return true; };
    // Repartidas: el texto se corta en tramos parejos y cada uno aporta las suyas; lo que sobre se llena con las mejores.
    const orden = new Map(todas.map((p, i) => [p, i])), tramos = Math.max(1, Math.ceil(cuantas / 5)), elegidas = new Set<Pregunta>(), porPuntaje = (x: Pregunta, y: Pregunta) => y.puntaje - x.puntaje;
    for (let i = 0; i < tramos; i++) { let van = 0; for (const p of todas.slice(Math.floor((i * todas.length) / tramos), Math.floor(((i + 1) * todas.length) / tramos)).sort(porPuntaje)) { if (van >= 4) break; if (cabe(p)) { elegidas.add(p); van++; } } }
    for (const p of [...todas].sort(porPuntaje)) { if (elegidas.size >= cuantas) break; if (!elegidas.has(p) && cabe(p)) elegidas.add(p); }
    return [...elegidas].sort((x, y) => orden.get(x)! - orden.get(y)!);
}

/** Dónde empieza y termina cada palabra de una frase, sin la puntuación pegada: para elegir con el dedo qué se tapa. */
export function palabras(frase: string): { de: number; a: number }[] {
    return [...frase.matchAll(/[\p{L}\p{N}]+(?:[.,'’-][\p{L}\p{N}]+)*/gu)].map((m) => ({ de: m.index, a: m.index + m[0].length }));
}
/** Tocar una palabra: si está al lado de lo tapado, se suma; si no, pasa a ser lo único tapado. */
export function tapar(p: Pick<Pregunta, "frase" | "de" | "a">, i: number): { de: number; a: number } {
    const l = palabras(p.frase), w = l[i]!, dentro = l.flatMap((x, n) => (x.a > p.de && x.de < p.a ? [n] : [])), uno = dentro[0] ?? -9, otro = dentro.at(-1) ?? -9;
    if (i === uno - 1) return { de: w.de, a: p.a };
    if (i === otro + 1) return { de: p.de, a: w.a };
    return w;
}
/** La pregunta que sale de lo que la persona marcó en sus apuntes, con la frase entera alrededor. null si no marcó nada que sirva. */
export function deLoMarcado(crudo: string, de: number, a: number): Pregunta | null {
    const texto = parrafos(crudo), marcado = limpio(texto.slice(de, a)).replace(/^[\s.,;:«»"“”()]+|[\s.,;:«»"“”()]+$/g, ""), f = frases(texto).find((x) => de >= x.de && de < x.a); if (!marcado || !f) return null;
    const frase = limpio(texto.slice(f.de, Math.max(f.a, a))), i = frase.indexOf(marcado, Math.max(0, limpio(texto.slice(f.de, de)).length - 2));
    return i < 0 || frase.length > 600 || marcado.length >= frase.length ? null : { frase, de: i, a: i + marcado.length, tipo: "propia", puntaje: 9 };
}
