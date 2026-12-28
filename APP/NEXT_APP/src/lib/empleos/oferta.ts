/**
 * Lee una oferta de trabajo como la leería una persona con experiencia: separa lo que exige de lo que solo desea, los
 * años, el idioma y los estudios, desde dónde se puede postular y qué conviene mirar con cuidado. Todo con reglas (sin
 * IA): el mismo texto da siempre el mismo resultado y cada conclusión cita la frase de donde sale.
 */
import { detectar, plano } from "./habilidades";

export type TipoExigencia = "excluyente" | "deseable" | "funcion";
export type ClaseExigencia = "habilidad" | "experiencia" | "estudios" | "idioma" | "ubicacion" | "actitud" | "otra";

export interface Exigencia {
    id: string;
    /** La frase de la oferta, tal cual. */
    texto: string;
    tipo: TipoExigencia;
    clase: ClaseExigencia;
    habilidades: string[];
    /** Basta con una de las habilidades («PostgreSQL o MongoDB»). */
    cualquiera: boolean;
    anios?: number;
}

export interface Alerta { id: string; titulo: string; detalle: string; cita?: string; grave: boolean }

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", bull: "•", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ", uuml: "ü", iquest: "¿", iexcl: "¡" };

/** Una oferta larga ronda los 30 KB de HTML. */
const MAX_HTML = 400_000;

/** HTML de una oferta → texto con un ítem por línea. El resultado es texto: se muestra escapado, nunca como HTML. */
export function htmlATexto(html: string): string {
    // La página es de terceros: ningún patrón vuelve a recorrer el texto desde cada «<» (ver html-ajeno).
    return html.slice(0, MAX_HTML)
        .replace(/<script\b[\s\S]*?(?:<\/script\s*>|$)/gi, " ")
        .replace(/<style\b[\s\S]*?(?:<\/style\s*>|$)/gi, " ")
        .replace(/<li\b[^<>]*>/gi, "\n• ")
        .replace(/<(?:br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/ul|\/ol)\b[^<>]*>/gi, "\n")
        .replace(/<[^<>]*>/g, " ")
        .replace(/&#(x?)([0-9a-f]+);/gi, (_, x: string, n: string) => { const c = parseInt(n, x ? 16 : 10); return c > 31 && c < 0x110000 && !(c >= 0xd800 && c <= 0xdfff) ? String.fromCodePoint(c) : " "; })
        .replace(/&([a-z]+);/gi, (t, n: string) => ENTIDADES[n] ?? t)
        .replace(/[ \t\u00a0]+/g, " ")
        .replace(/ *\n */g, "\n")
        .replace(/\n•\s*\n/g, "\n• ")
        .replace(/(?<!\n)\n{2,}•/g, "\n•")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

type Seccion = "excluyente" | "deseable" | "funciones" | "beneficios" | "empresa" | "suelto";
const TITULOS: [Seccion, RegExp][] = [
    ["deseable", /^(?:requisitos? |requerimientos? |habilidades |conocimientos )?(?:deseables?|no excluyentes?|valorad[oa]s?|opcionales?|se valora(?:ra)?|plus|sera un plus|nice[- ]to[- ]haves?|bonus(?: points)?|preferred(?: qualifications| skills)?|desirable|good to have|it'?s a plus|suma(?:n)? puntos|ideal(?:mente)?)\b/],
    ["excluyente", /^(?:requisitos?|requerimientos?|excluyentes?|que (?:buscamos|necesitas|pedimos|esperamos)|lo que (?:buscamos|necesitas|pedimos)|perfil(?: buscado| requerido| del cargo)?|must[- ]haves?|requirements?|(?:minimum |basic |required )?qualifications|required skills|what (?:you'?ll need|we'?re looking for|you bring|we need)|who you are|about you|your (?:profile|background|experience)|skills|experiencia requerida|formacion|conocimientos)\b/],
    ["funciones", /^(?:funciones|responsabilidades|principales (?:funciones|responsabilidades)|que haras|tus (?:funciones|desafios)|el (?:rol|desafio)|descripcion del cargo|objetivo del cargo|mision|tareas|responsibilities|what you'?ll (?:do|be doing)|the role|your role|day[- ]to[- ]day|key responsibilities|duties)\b/],
    ["beneficios", /^(?:beneficios|que ofrecemos|ofrecemos|te ofrecemos|condiciones|nuestros beneficios|benefits|perks|what we offer|we offer|compensation|why (?:join|work)|por que (?:unirte|trabajar))\b/],
    ["empresa", /^(?:sobre (?:nosotros|la empresa|el proyecto)|quienes somos|acerca de|la empresa|proyectos?|about (?:us|the (?:company|team|project))|who we are|our (?:company|mission|story)|company)\b/],
];

/** Un título de sección es corto y no lleva punto final; «Requisitos: 3 años en…» en una sola línea también vale. */
function seccionDe(linea: string): { seccion: Seccion; resto: string } | null {
    const p = plano(linea).replace(/^[^\p{L}\p{N}]+/u, "");
    for (const [seccion, re] of TITULOS) {
        const m = re.exec(p);
        if (!m) continue;
        const dos = linea.indexOf(":");
        if (dos >= 0 && dos < 60) return { seccion: /no excluyente/.test(p.slice(0, 60)) ? "deseable" : seccion, resto: linea.slice(dos + 1).trim() };
        // «Conocimientos de Tableau» es un requisito, no un título: nombra algo concreto.
        if (p.length <= 48 && !/[.;,]$/.test(p) && detectar(linea).length === 0) return { seccion, resto: "" };
    }
    return null;
}

const DESEABLE = /\b(?:deseable|no excluyente|idealmente|se valora(?:ra)?|(?:sera|es) un plus|un plus|nice to have|bonus|preferred|a plus|valorable|suma puntos|preferentemente|de preferencia)\b/;
const EXCLUYENTE = /(?<!no )\b(?:excluyente|imprescindible|indispensable|obligatori[oa]|must have|mandatory|required)\b/;
const ANIOS = [
    /(\d{1,2})\s*(?:\+|o mas|a mas)?\s*(?:-|–|a|to)?\s*(?:\d{1,2})?\s*(?:\+|o mas)?\s*(?:anos?|years?|yrs?)\b/,
    /\b(un|dos|tres|cuatro|cinco|seis|siete|ocho|diez)\s+(?:o mas\s+)?anos?\b/,
];
const PALABRAS: Record<string, number> = { un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, diez: 10 };

/** Años que pide la frase (el menor del rango), o undefined. No confunde «desde hace 20 años lideramos el mercado». */
export function aniosPedidos(frase: string): number | undefined {
    const p = plano(frase);
    if (/\b(?:fundad|trayectoria de|desde hace|hace mas de|founded|in business|empresa con|compania con|edad|age)\b/.test(p)) return undefined;
    const n = ANIOS[0]!.exec(p);
    if (n) { const v = Number(n[1]); return v >= 1 && v <= 20 ? v : undefined; }
    const l = ANIOS[1]!.exec(p);
    return l ? PALABRAS[l[1]!] : undefined;
}

const ESTUDIOS = /\b(?:titulo|titulad[oa]|egresad[oa]|ingenier[oa]|ingenieria (?:civil|en|informatica|comercial|industrial)|licenciad[oa]|carrera (?:de|tecnica|profesional|universitaria)|tecnico (?:nivel|en|superior)|universitari[oa]|degree|bachelor|bs\/ms|computer science|magister|master'?s|diplomado|certificacion|certification)\b/;
const IDIOMA = /\b(ingles|english|portugues|portuguese|frances|french|aleman|german|bilingue|bilingual)\b/;
const ACTITUD = /\b(?:proactiv|trabajo en equipo|comunicacion|autonom|responsab|orden|adaptab|aprend|motivad|teamwork|communication|self[- ]starter|ownership|curios|pensamiento|resolucion de problemas|problem[- ]solving|empat|compromis|judg?ment|independent)/;
const LUGAR = /\b(?:residir|residencia|residente|vivir en|based in|located in|must (?:live|reside)|ubicad[oa] en|disponibilidad para (?:viajar|trasladar)|work(?:ing)? authori[sz]ation|authorized to work|permiso de trabajo|visa)\b/;

/** Lo más largo que se lee de una sola línea: las reglas de abajo se demoran con el cuadrado de su largo. */
const MAX_LINEA = 2_000;

/** Parte la oferta en frases con su sección. */
export function frases(texto: string): { seccion: Seccion; texto: string }[] {
    const salida: { seccion: Seccion; texto: string }[] = [];
    let seccion: Seccion = "suelto";
    for (const cruda of texto.split(/\n+/)) {
        const linea = cruda.slice(0, MAX_LINEA).replace(/^[\s•·*▪◦●✓✔➤>–—-]+/u, "").trim();
        if (!linea) continue;
        const t = seccionDe(linea);
        let resto = linea;
        if (t) { seccion = t.seccion; resto = t.resto; if (!resto) continue; }
        // Un párrafo largo se parte en frases; los ítems cortos quedan enteros. «.NET», «Next.js» y «3.5» no se cortan.
        const partes = resto.length > 170 ? resto.split(/(?<=[.;!?])\s+(?=[\p{Lu}¿¡•])/u) : [resto];
        for (const x of partes) { const y = x.replace(/\s+/g, " ").trim(); if (y.length > 2) salida.push({ seccion, texto: y.slice(0, 400) }); }
    }
    return salida;
}

/** Lo que pide la oferta, en orden: primero lo excluyente, después lo deseable y al final lo que se nombra en las funciones. */
export function leerExigencias(texto: string): Exigencia[] {
    const lista: Exigencia[] = [], vistas = new Set<string>();
    for (const f of frases(texto)) {
        if (f.seccion === "beneficios" || f.seccion === "empresa") continue;
        const p = plano(f.texto), habilidades = detectar(f.texto), anios = aniosPedidos(f.texto);
        const clase: ClaseExigencia =
            LUGAR.test(p) ? "ubicacion"
            : IDIOMA.test(p) && habilidades.length === 0 ? "idioma"
            : anios !== undefined && habilidades.length === 0 ? "experiencia"
            : habilidades.length > 0 ? "habilidad"
            : ESTUDIOS.test(p) ? "estudios"
            : ACTITUD.test(p) ? "actitud"
            : /\bexperiencia|experience|conocimiento|knowledge|manejo|dominio/.test(p) ? "experiencia"
            : "otra";
        let tipo: TipoExigencia;
        if (f.seccion === "funciones") tipo = "funcion";
        else if (EXCLUYENTE.test(p)) tipo = "excluyente";
        else if (DESEABLE.test(p) || f.seccion === "deseable") tipo = "deseable";
        else if (f.seccion === "excluyente") tipo = "excluyente";
        // Texto suelto (avisos sin títulos): solo cuenta si de verdad pide algo.
        else if (anios !== undefined || clase === "estudios" || clase === "idioma" || (habilidades.length > 0 && /\b(?:experiencia|experience|conocimiento|manejo|dominio|knowledge|proficien|strong|requerid|buscamos|looking for|need)/.test(p))) tipo = "excluyente";
        else if (habilidades.length > 0) tipo = "funcion";
        else continue;
        if (tipo === "funcion" && habilidades.length === 0) continue;
        if (clase === "otra" && tipo !== "excluyente") continue;
        const clave = plano(f.texto).replace(/[^a-z0-9]/g, "").slice(0, 80);
        if (vistas.has(clave)) continue;
        vistas.add(clave);
        const cualquiera = habilidades.length > 1 && /\s(?:o|u|or|y\/o|and\/or)\s|\w\s?\/\s?\w|\balgun[oa]?\b|\bsimilar(?:es)?\b|\botros?\b/.test(p) && !/,.*\sy\s/.test(p.replace(/\([^)]*\)/g, ""));
        lista.push({ id: `x${lista.length}`, texto: f.texto, tipo, clase, habilidades, cualquiera, ...(anios !== undefined ? { anios } : {}) });
    }
    const orden: Record<TipoExigencia, number> = { excluyente: 0, deseable: 1, funcion: 2 };
    return lista.sort((a, b) => orden[a.tipo] - orden[b.tipo]).slice(0, 60);
}

export type Seniority = "practica" | "junior" | "semi" | "senior" | "jefatura";
export function seniorityDe(titulo: string, texto = ""): Seniority | null {
    const t = plano(titulo), todo = `${t} ${plano(texto).slice(0, 600)}`;
    if (/\b(?:practica|practicante|intern|internship|trainee)\b/.test(t)) return "practica";
    if (/\b(?:head|lead|lider|jefe|jefa|gerente|manager|director|directora|cto|principal|staff)\b/.test(t)) return "jefatura";
    if (/\bsemi[ -]?senior|\bssr\b|\bmid(?:[ -]level)?\b|\bintermedi[oa]\b/.test(todo)) return "semi";
    if (/\b(?:senior|sr)\b/.test(t)) return "senior";
    if (/\b(?:junior|jr|recien egresad)/.test(t)) return "junior";
    if (/\bsenior\b/.test(todo)) return "senior";
    return null;
}

const LATAM = /\b(?:latam|latin america|latinoamerica|america latina|south america|sudamerica|americas|worldwide|anywhere|global(?:ly)?|cualquier (?:pais|lugar)|todo el mundo|chile)\b/;
const PAISES: [string, RegExp][] = [["México", /mexico/], ["Argentina", /argentina/], ["Perú", /peru/], ["Colombia", /colombia/], ["Brasil", /brazil|brasil/], ["Uruguay", /uruguay/], ["Ecuador", /ecuador/], ["Bolivia", /bolivia/], ["Costa Rica", /costa rica/], ["Panamá", /panama/], ["Guatemala", /guatemala/], ["República Dominicana", /dominican/],
    ["Estados Unidos", /united states|estados unidos|usa?/], ["Canadá", /canada/], ["Reino Unido", /united kingdom|reino unido|uk|england/], ["España", /spain|espana/], ["Portugal", /portugal/], ["Alemania", /germany|alemania/], ["Francia", /france|francia/], ["Italia", /italy|italia/], ["Países Bajos", /netherlands|paises bajos/], ["Irlanda", /ireland|irlanda/], ["Polonia", /poland|polonia/], ["India", /india/], ["Filipinas", /philippines|filipinas/], ["Australia", /australia/], ["Singapur", /singapore|singapur/]];
/** El país donde hay que presentarse, si la oferta solo nombra lugares fuera de Chile. */
function afuera(ubicaciones: string[]): string | null {
    const t = plano(ubicaciones.join(", "));
    return /\bchile\b/.test(t) ? null : PAISES.find(([, re]) => new RegExp(`\\b(?:${re.source})\\b`).test(t))?.[0] ?? null;
}

/** ¿Se puede postular desde Chile? «no» solo si la oferta lo dice; null si no dice nada. */
export function desdeChile(ubicaciones: string[], texto: string, presencial = false): { puede: boolean | null; cita?: string; pais?: string } {
    const pais = presencial ? afuera(ubicaciones) : null;
    if (pais) return { puede: false, pais };
    const lugares = plano(ubicaciones.join(", "));
    if (LATAM.test(lugares)) return { puede: true, cita: ubicaciones.join(", ") };
    for (const f of frases(texto)) {
        const p = plano(f.texto);
        if (!LUGAR.test(p) && !/\b(?:us|usa|eu|uk|canada|europe|u\.s\.)[- ]only\b|\bonly (?:candidates|applicants|open)/.test(p)) continue;
        if (LATAM.test(p)) return { puede: true, cita: f.texto };
        if (/\b(?:residir|residencia|vivir en|based in|located in|must (?:live|reside)|only|authori[sz]ation|authorized)\b/.test(p)
            && /\b(?:usa?|u\.s\.|united states|canada|europe|eu|uk|united kingdom|mexico|colombia|argentina|peru|brazil|brasil|spain|espana|germany|india|philippines)\b/.test(p)) return { puede: false, cita: f.texto };
    }
    return { puede: null };
}

export interface DatosOferta {
    titulo: string;
    texto: string;
    ubicaciones?: string[];
    /** Hay que ir a la oficina, todos los días o algunos. */
    presencial?: boolean;
    tieneSueldo: boolean;
    postulantes?: number | null;
    publicada?: Date | null;
}

/** Lo que conviene mirar con cuidado antes de gastar tiempo. Cada una con su motivo y la frase que la provoca. */
const PROHIBIDO = /\b(?:edad (?:entre|de|desde|hasta|maxima|minima|ideal|requerida)|(?:entre|de) \d{2} (?:y|a) \d{2} anos(?! de experiencia)|(?:menor(?:es)?|hasta|maximo) (?:de |los )?\d{2} anos(?! de experiencia)|(?:sexo|genero) (?:femenino|masculino)|solo (?:hombres|mujeres|varones|damas|senoritas)|(?:buena|excelente) presencia|(?:cv|curriculum|foto(?:grafia)?) (?:con foto(?:grafia)?|(?:actual|reciente|de cuerpo entero))|solter[oa]s?|sin hijos)\b/;

export function leerAlertas(o: DatosOferta, exigencias = leerExigencias(o.texto), hoy = new Date()): Alerta[] {
    const alertas: Alerta[] = [], lista = frases(o.texto), nivel = seniorityDe(o.titulo, o.texto);
    const busca = (re: RegExp) => lista.find((f) => re.test(plano(f.texto)))?.texto;
    const pon = (id: string, grave: boolean, titulo: string, detalle: string, cita?: string) => alertas.push({ id, grave, titulo, detalle, ...(cita ? { cita } : {}) });

    const lugar = desdeChile(o.ubicaciones ?? [], o.texto, o.presencial);
    if (lugar.pais) pon("lugar", true, `Hay que ir a la oficina en ${lugar.pais}`, "Solo te sirve si estás dispuesto a mudarte y la empresa ayuda con el permiso de trabajo.");
    else if (lugar.puede === false) pon("lugar", true, "No parece abierta a Chile", "Pide vivir o poder trabajar en otro país. Pregunta antes de postular.", lugar.cita);

    const anios = Math.max(0, ...exigencias.filter((x) => x.tipo === "excluyente").map((x) => x.anios ?? 0));
    if ((nivel === "junior" || nivel === "practica") && anios >= 3) pon("junior", true, `Dice ${nivel === "junior" ? "junior" : "práctica"}, pero pide ${anios} años`, "Es un cargo con más experiencia pagado como inicial. Negocia el sueldo por los años, no por el título.", exigencias.find((x) => x.anios === anios)?.texto);

    const tecnicas = new Set(exigencias.filter((x) => x.tipo !== "deseable" && !x.cualquiera).flatMap((x) => x.habilidades));
    if (tecnicas.size >= 13) pon("todologo", false, `Pide ${tecnicas.size} conocimientos distintos`, "Suele ser el trabajo de varias personas en una. Pregunta qué se usa todos los días y quién más está en el equipo.");

    if (!o.tieneSueldo) {
        const cita = busca(/\b(?:sueldo|renta|salario|remuneracion|salary) (?:a convenir|acorde|competitiv|segun)|competitive salary\b/);
        pon("sueldo", false, "No dice cuánto paga", "Pide el rango en el primer contacto y da el tuyo después.", cita);
    }
    const honorarios = busca(/\b(?:honorarios|boleta|contractor|independent contractor|freelance|facturar|por proyecto)\b/);
    if (honorarios) pon("honorarios", false, "Es a honorarios o como contratista", "Sin vacaciones pagadas, finiquito ni seguro de cesantía. Compara el líquido con esa diferencia en mente.", honorarios);
    const variable = busca(/\b(?:comisiones|renta variable|sueldo variable|on[- ]target earnings|ote|solo comision)\b/);
    if (variable) pon("variable", false, "Parte del pago es variable", "Pregunta cuánto es fijo y cuánto ganó el equipo el año pasado en la parte variable.", variable);
    const guardia = busca(/\b(?:24\/7|24x7|on[- ]call|turnos? rotativos?|disponibilidad (?:total|absoluta|full|inmediata para emergencias)|fines de semana|weekends)\b/);
    if (guardia) pon("horario", false, "Puede pedir trabajo fuera de horario", "Pregunta cada cuánto toca y si se paga aparte.", guardia);
    const presion = busca(/\b(?:bajo presion|alta presion|tolerancia a la (?:presion|frustracion)|under pressure|fast[- ]paced|ponerse la camiseta|ponte la camiseta|somos una familia|like a family|multitask|wear many hats|multiples sombreros)\b/);
    if (presion) pon("presion", false, "El aviso adelanta un ritmo exigente", "Pregunta por la rotación del equipo y por qué está abierto el cargo.", presion);
    const pagar = busca(/\b(?:pagar? (?:una|la|el) (?:capacitacion|curso|inscripcion|matricula)|costo de (?:capacitacion|inscripcion)|deposito inicial|inversion inicial|enviar (?:foto|copia) (?:del|de tu) carnet|clave unica|datos bancarios)\b/);
    if (pagar) pon("estafa", true, "Pide dinero o datos delicados", "Una empresa seria no cobra por postular ni pide tu clave. No sigas sin verificarla.", pagar);
    // Artículo 2 del Código del Trabajo: un aviso no puede exigirlo. «Sin distinción de edad ni sexo» dice lo contrario.
    const ilegal = lista.find((f) => { const p = plano(f.texto); return PROHIBIDO.test(p) && !/\bsin (?:distincion|importar|limite)|independiente|no discrimin|inclusi|igualdad|diversidad/.test(p); })?.texto;
    if (ilegal) pon("discrimina", true, "Exige algo que la ley no permite pedir", "Un aviso no puede poner como requisito la edad, el sexo, el estado civil ni la apariencia. Se puede denunciar en la Dirección del Trabajo.", ilegal);
    const gratis = busca(/\b(?:prueba tecnica no remunerada|proyecto de prueba|semana de prueba|dia de prueba|unpaid (?:trial|test)|take[- ]home)\b/);
    if (gratis) pon("prueba", false, "Tiene una prueba que haces en tu casa", "Pregunta cuántas horas toma. Más de cuatro sin pago es mucho.", gratis);

    if (o.postulantes && o.postulantes >= 200) pon("muchos", false, `Ya postularon ${o.postulantes.toLocaleString("es-CL")} personas`, "Un CV genérico se pierde ahí. Adáptalo y busca a alguien de la empresa para escribirle.");
    if (o.publicada) {
        const dias = Math.floor((hoy.getTime() - o.publicada.getTime()) / 86_400_000);
        if (dias >= 45) pon("antigua", false, `Lleva ${dias} días publicada`, "Puede estar cerrada, o cuesta llenarla por algo. Pregunta si sigue activa.");
    }
    return alertas.sort((a, b) => Number(b.grave) - Number(a.grave));
}
