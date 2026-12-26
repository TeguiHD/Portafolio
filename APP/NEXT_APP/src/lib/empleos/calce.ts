/**
 * Compara un CV con lo que pide una oferta y dice, con evidencia, qué está cubierto, qué está a medias y qué falta.
 * El número sale de aquí, no de la IA: así es estable y se puede explicar.
 */
import { detectar, nombreHabilidad, plano, PORID } from "./habilidades";
import { desdeChile, leerAlertas, leerExigencias, seniorityDe, type Alerta, type DatosOferta, type Exigencia } from "./oferta";

export interface CvParaCalce {
    titulo: string;
    resumen: string | null;
    ubicacion?: string | null;
    habilidades: { categoria: string; items: string[] }[];
    experiencias: { cargo: string; empresa: string; desde: string; hasta: string | null; actual: boolean; descripcion: string | null; logros: string[] }[];
    proyectos: { nombre: string; descripcion: string | null; tecnologias: string[] }[];
    estudios: { titulo: string; institucion: string; area?: string | null }[];
    certificaciones: { nombre: string; emisor?: string | null }[];
    idiomas: { idioma: string; nivel: string }[];
}

export type Cumple = "si" | "parcial" | "no" | "revisar";
export interface Medida extends Exigencia {
    cumple: Cumple;
    /** Dónde del CV está la prueba («Experiencia en Municipalidad»). */
    evidencia: string[];
    /** Por qué quedó a medias o hay que revisarla a mano. */
    nota?: string;
    /** Habilidades de la frase que el CV no nombra. */
    faltan: string[];
}

export type Decision = "postula" | "adapta" | "aprende" | "pasa";
export interface Calce {
    puntaje: number;
    decision: Decision;
    motivo: string;
    exigencias: Medida[];
    alertas: Alerta[];
    coinciden: string[];
    faltan: string[];
    /** Palabras de la oferta que el CV sí respalda pero no nombra igual o solo nombra una vez. */
    destacar: string[];
    aniosCv: number;
}

const MESES: Record<string, number> = { ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12, dec: 12 };
/** Fecha del CV en meses desde el año 0: acepta «2023-05», «05/2023», «mayo 2023» y «2023». */
export function enMeses(fecha: string | null | undefined): number | null {
    if (!fecha) return null;
    const p = plano(fecha), anio = /(?:19|20)\d{2}/.exec(p);
    if (!anio) return null;
    const resto = p.replace(anio[0], " ");
    const palabra = /\b([a-z]{3})[a-z]*\b/.exec(resto), numero = /\b(0?[1-9]|1[0-2])\b/.exec(resto);
    const mes = (palabra && MESES[palabra[1]!]) || (numero ? Number(numero[1]) : 1);
    return Number(anio[0]) * 12 + mes - 1;
}

/** Años trabajados, sin contar dos veces los periodos que se cruzan. */
export function aniosDe(lista: CvParaCalce["experiencias"], hoy = new Date()): number {
    const ahora = hoy.getFullYear() * 12 + hoy.getMonth();
    const tramos = lista.map((e) => {
        const a = enMeses(e.desde), b = e.actual || !e.hasta ? ahora : enMeses(e.hasta) ?? (/actual|present|hoy/i.test(e.hasta) ? ahora : null);
        return a !== null && b !== null && b >= a ? ([a, Math.min(b, ahora) + 1] as const) : null;
    }).filter((x) => x !== null).sort((x, y) => x[0] - y[0]);
    let total = 0, fin = -Infinity;
    for (const [a, b] of tramos) { total += Math.max(0, b - Math.max(a, fin)); fin = Math.max(fin, b); }
    return Math.round((total / 12) * 10) / 10;
}

const NIVEL_IDIOMA: [RegExp, number][] = [[/\b(?:nativo|native|bilingue|bilingual|c2)\b/, 5], [/\b(?:c1|avanzado|advanced|fluid[oa]|fluent|profesional|professional)\b/, 4], [/\b(?:b2|intermedio alto|upper)\b/, 3], [/\b(?:b1|intermedio|intermediate|conversational|conversacional)\b/, 2], [/\b(?:a1|a2|basico|basic|elemental)\b/, 1]];
const nivelDe = (texto: string, porDefecto: number) => NIVEL_IDIOMA.find(([re]) => re.test(plano(texto)))?.[1] ?? porDefecto;
const IDIOMAS: [string, RegExp][] = [["inglés", /\b(?:ingles|english)\b/], ["portugués", /\b(?:portugues|portuguese)\b/], ["francés", /\b(?:frances|french)\b/], ["alemán", /\b(?:aleman|german)\b/]];

/** Dónde aparece cada habilidad en el CV. */
export function mapaDelCv(cv: CvParaCalce): Map<string, string[]> {
    const mapa = new Map<string, string[]>();
    const pon = (texto: string, donde: string) => { for (const id of detectar(texto)) { const l = mapa.get(id) ?? []; if (!l.includes(donde)) mapa.set(id, [...l, donde]); } };
    for (const e of cv.experiencias) pon([e.cargo, e.descripcion ?? "", ...e.logros].join(". "), `Experiencia en ${e.empresa}`);
    for (const p of cv.proyectos) pon([p.nombre, p.descripcion ?? "", p.tecnologias.join(", ")].join(". "), `Proyecto ${p.nombre}`);
    for (const c of cv.certificaciones) pon(c.nombre, `Certificación ${c.nombre}`);
    for (const e of cv.estudios) pon(`${e.titulo} ${e.area ?? ""}`, `Estudios: ${e.titulo}`);
    for (const s of cv.habilidades) pon(s.items.join(", "), "Lista de habilidades");
    pon(`${cv.titulo}. ${cv.resumen ?? ""}`, "Resumen");
    return mapa;
}

/** Palabras que acompañan a los años sin decir de qué son: «en cargos similares», «en el área». */
const SIN_TEMA = /^(?:cargos?|puestos?|roles?|funci|simil|area|rubro|sector|indust|empres|labor|gener|mismo|misma|afin|equipo|trabaj|experi|compro|minimo|minima|menos|ano|anos|posici|relaci|years?|position|similar|with|field)/;
const raiz = (w: string) => w.slice(0, 6);

/** De qué son los años que pide la frase: un cargo («como analista de datos») o un tema («en minería»). */
function temaDe(frase: string): { palabras: string[]; frase: string; cargo: boolean } | null {
    const m = /(?:a[nñ]os?|experiencia|years?|experience)[^,.;:()]*?\s(como|en|as an?|in)\s+(?:el |la |los |las |un |una )?([^,.;:()]+)/i.exec(frase);
    if (!m) return null;
    const palabras = (plano(m[2]!).match(/[a-z]{4,}/g) ?? []).filter((w) => !SIN_TEMA.test(w));
    return palabras.length ? { palabras, frase: m[2]!.trim(), cargo: /^(?:como|as)/i.test(m[1]!) } : null;
}

function medir(x: Exigencia, cv: CvParaCalce, mapa: Map<string, string[]>, anios: number, hoy: Date): Medida {
    const base = { ...x, evidencia: [] as string[], faltan: [] as string[] };
    const p = plano(x.texto);
    if (x.clase === "habilidad" || (x.clase === "experiencia" && x.habilidades.length > 0)) {
        const tiene = x.habilidades.filter((id) => mapa.has(id)), faltan = x.habilidades.filter((id) => !mapa.has(id));
        const cercanas = faltan.filter((id) => PORID.get(id)?.cerca?.some((c) => mapa.has(c)));
        const evidencia = [...new Set(tiene.flatMap((id) => mapa.get(id)!))].slice(0, 3);
        let cumple: Cumple = x.cualquiera ? (tiene.length ? "si" : cercanas.length ? "parcial" : "no") : faltan.length === 0 ? "si" : tiene.length || cercanas.length ? "parcial" : "no";
        let nota: string | undefined;
        if (cumple === "parcial" && !tiene.length) nota = `Tienes algo cercano: ${[...new Set(cercanas.flatMap((id) => PORID.get(id)!.cerca!.filter((c) => mapa.has(c))))].slice(0, 2).map(nombreHabilidad).join(" y ")}`;
        else if (cumple === "parcial") nota = `Falta ${faltan.slice(0, 3).map(nombreHabilidad).join(", ")}`;
        else if (cumple === "si" && evidencia.length === 1 && evidencia[0] === "Lista de habilidades") nota = "Solo está en la lista: muéstrala en una experiencia o un proyecto";
        if (x.anios !== undefined && cumple !== "no") {
            const con = cv.experiencias.filter((e) => { const d = detectar([e.cargo, e.descripcion ?? "", ...e.logros].join(". ")); return x.habilidades.some((id) => d.includes(id)); });
            const suyos = Math.max(aniosDe(con, hoy), 0);
            if (suyos < x.anios && anios < x.anios) { cumple = "parcial"; nota = `Pide ${x.anios} años y tu CV suma ${anios.toLocaleString("es-CL")}`; }
            else if (suyos < x.anios) { cumple = cumple === "si" ? "parcial" : cumple; nota = `Tu CV muestra ${suyos.toLocaleString("es-CL")} de los ${x.anios} años con esto: dilo si son más`; }
        }
        return { ...base, cumple, evidencia, faltan: x.cualquiera && tiene.length ? [] : faltan, ...(nota ? { nota } : {}) };
    }
    if (x.anios !== undefined) {
        const enTexto = (n: number) => n.toLocaleString("es-CL"), tema = temaDe(x.texto);
        if (tema && anios >= x.anios) {
            // Los años valen si son de eso: diez de garzona no son diez de analista.
            const raices = tema.palabras.map(raiz), con = cv.experiencias.filter((e) => (plano(tema.cargo ? e.cargo : [e.cargo, e.empresa, e.descripcion ?? "", ...e.logros].join(" ")).match(/[a-z]{4,}/g) ?? []).some((w) => raices.includes(raiz(w))));
            const suyos = aniosDe(con, hoy), donde = tema.cargo ? `como ${con[0]?.cargo}` : `en ${con[0]?.empresa}`, evidencia = suyos ? [`${enTexto(suyos)} años ${con.length > 1 ? `en ${con.length} trabajos` : donde}`] : [];
            if (suyos >= x.anios) return { ...base, cumple: "si", evidencia };
            return { ...base, cumple: "parcial", evidencia, nota: suyos ? `${tema.cargo ? "Con ese cargo" : "En eso"} tu CV muestra ${enTexto(suyos)} años; en total suma ${enTexto(anios)}` : `Tu CV suma ${enTexto(anios)} años, pero no nombra «${tema.frase}»` };
        }
        const cumple: Cumple = anios >= x.anios ? "si" : anios >= x.anios * 0.65 ? "parcial" : "no";
        return { ...base, cumple, evidencia: anios ? [`${enTexto(anios)} años sumados en tu experiencia`] : [], ...(cumple !== "si" ? { nota: `Pide ${x.anios} años y tu CV suma ${enTexto(anios)}` } : {}) };
    }
    if (x.clase === "idioma") {
        const [nombre, re] = IDIOMAS.find(([, r]) => r.test(p)) ?? ["inglés", IDIOMAS[0]![1]];
        const mio = cv.idiomas.find((i) => re.test(plano(i.idioma)));
        if (!mio) return { ...base, cumple: "no", nota: `Tu CV no dice tu nivel de ${nombre}` };
        const pide = nivelDe(x.texto, 2), tengo = nivelDe(mio.nivel, 2);
        return { ...base, cumple: tengo >= pide ? "si" : tengo === pide - 1 ? "parcial" : "no", evidencia: [`${mio.idioma}: ${mio.nivel}`], ...(tengo < pide ? { nota: "Pide un nivel más alto que el de tu CV" } : {}) };
    }
    if (x.clase === "estudios") {
        const hay = [...cv.estudios.map((e) => e.titulo), ...cv.certificaciones.map((c) => c.nombre)];
        const formal = cv.estudios.length > 0;
        return { ...base, cumple: formal ? "revisar" : "no", evidencia: hay.slice(0, 2), nota: formal ? "Compara tú si tu título sirve: cada empresa lo mide distinto" : "Tu CV no tiene estudios" };
    }
    if (x.clase === "ubicacion") {
        const c = desdeChile([], x.texto);
        return { ...base, cumple: c.puede === true ? "si" : c.puede === false ? "no" : "revisar", evidencia: cv.ubicacion ? [cv.ubicacion] : [], ...(c.puede === null ? { nota: "Confirma si aceptan postulaciones desde Chile" } : {}) };
    }
    return { ...base, cumple: "revisar", nota: x.clase === "actitud" ? "Se prueba con un ejemplo, no con un adjetivo" : "No se puede comprobar solo con el CV" };
}

const PESO: Record<Exigencia["tipo"], number> = { excluyente: 3, deseable: 1, funcion: 1 };
const VALOR: Record<Cumple, number> = { si: 1, parcial: 0.5, no: 0, revisar: 0 };

export function calcular(cv: CvParaCalce, oferta: DatosOferta, hoy = new Date()): Calce {
    const mapa = mapaDelCv(cv), anios = aniosDe(cv.experiencias, hoy);
    const exigencias = leerExigencias(oferta.texto).map((x) => medir(x, cv, mapa, anios, hoy));
    const alertas = leerAlertas(oferta, exigencias, hoy);
    const medibles = exigencias.filter((x) => x.cumple !== "revisar");
    const peso = medibles.reduce((a, x) => a + PESO[x.tipo], 0);
    const logrado = medibles.reduce((a, x) => a + PESO[x.tipo] * VALOR[x.cumple], 0);
    const sinCubrir = medibles.filter((x) => x.tipo === "excluyente" && x.cumple === "no").length;
    let puntaje = peso ? Math.round((logrado / peso) * 100) : 0;
    // Un excluyente sin nada que mostrar pesa más que varios deseables cubiertos.
    if (sinCubrir > 0) puntaje = Math.min(puntaje, Math.max(35, 88 - sinCubrir * 9));

    const pedidas = [...new Set(exigencias.flatMap((x) => x.habilidades))];
    const faltan = [...new Set(exigencias.flatMap((x) => x.faltan))], coinciden = pedidas.filter((id) => mapa.has(id));
    const textoCv = plano([cv.titulo, cv.resumen ?? ""].join(" "));
    const destacar = coinciden.filter((id) => !detectar(textoCv).includes(id)).slice(0, 6);

    // El cargo está muy por debajo de lo que ya hace: calzar con todo no lo vuelve buena idea.
    const nivel = seniorityDe(oferta.titulo), bajo = (nivel === "practica" && anios >= 1) || (nivel === "junior" && anios >= 5);
    if (bajo) alertas.push({ id: "nivel", grave: false, titulo: nivel === "practica" ? "Es un cargo de práctica" : "Es un cargo junior", detalle: `Tu CV suma ${anios.toLocaleString("es-CL")} años. Probablemente pague menos de lo que te corresponde.` });
    // Con dos conocimientos o menos en juego, el porcentaje dice poco.
    const pocaSenal = pedidas.length < 3;
    const cerrada = alertas.some((a) => a.id === "lugar" || a.id === "estafa");
    let decision: Decision, motivo: string;
    const cuantos = (n: number) => (n === 1 ? "un requisito excluyente" : `${n} requisitos excluyentes`);
    if (medibles.length === 0) { decision = "adapta"; motivo = "El aviso casi no dice qué pide. Pregunta por el detalle antes de invertir tiempo."; }
    else if (cerrada) { decision = "pasa"; motivo = alertas.find((a) => a.id === "lugar" || a.id === "estafa")!.titulo + "."; }
    else if (bajo) { decision = "pasa"; motivo = nivel === "practica" ? "Es una práctica y ya tienes experiencia. Busca un cargo de tu nivel." : "Es junior y ya pasaste ese nivel. Postula solo si el sueldo te sirve."; }
    else if (pocaSenal && puntaje >= 55) { decision = "adapta"; motivo = "Calzas con lo poco que pide, pero el aviso nombra casi nada concreto. Léelo entero antes de postular."; }
    else if (puntaje >= 75 && sinCubrir === 0) { decision = "postula"; motivo = "Cubres lo excluyente. Postula pronto y adapta solo el resumen."; }
    else if (puntaje >= 55) { decision = "adapta"; motivo = sinCubrir ? `Vale la pena, pero te falta ${cuantos(sinCubrir)}. Adapta el CV y prepara qué dirás sobre eso.` : "Vale la pena: tienes la base, pero el CV no lo muestra bien."; }
    else if (puntaje >= 35) { decision = "aprende"; motivo = `Te falta ${sinCubrir ? cuantos(sinCubrir) : "parte importante"}. Úsala como guía de lo que conviene aprender.`; }
    else { decision = "pasa"; motivo = "Está lejos de tu perfil actual. Tu tiempo rinde más en otra oferta."; }
    return { puntaje, decision, motivo, exigencias, alertas, coinciden, faltan, destacar, aniosCv: anios };
}

export const DECISIONES: Record<Decision, string> = { postula: "Postula ya", adapta: "Adapta el CV y postula", aprende: "Aprende primero", pasa: "Mejor busca otra" };

export interface PasoAprender { id: string; nombre: string; horas: number; guia?: string; base?: string; pedida: "excluyente" | "deseable" | "funcion"; practica: string }
const PRACTICA: Record<string, string> = {
    lenguaje: "Reescribe un script tuyo en este lenguaje y súbelo con pruebas.",
    front: "Rehaz una pantalla de un proyecto tuyo con esto y mide el antes y el después.",
    back: "Arma un servicio chico con tres rutas, pruebas y documentación.",
    datos: "Carga datos abiertos de datos.gob.cl y responde cinco preguntas con consultas.",
    nube: "Despliega un proyecto tuyo con esto y escribe los pasos en el README.",
    ia: "Resuelve con esto una tarea que hoy haces a mano y mide cuánto tiempo ahorra.",
    seguridad: "Revisa un proyecto tuyo con la guía y anota qué encontraste y cómo lo arreglaste.",
    movil: "Lleva una pantalla de un proyecto tuyo al teléfono y pruébala en un equipo real.",
    calidad: "Agrégalo a un proyecto que ya tengas y deja el resultado a la vista.",
    diseno: "Rediseña un flujo de un sitio que uses y explica cada decisión.",
    marketing: "Aplícalo a tu portafolio durante dos semanas y guarda los números.",
    gestion: "Prepara un ejemplo tuyo con problema, qué hiciste y resultado con un número.",
    oficina: "Resuelve un caso real con esto y deja la planilla o el informe como muestra.",
    industria: "Simula una planta chica con esto y graba un minuto mostrando cómo responde.",
};

/** Qué aprender primero: lo excluyente antes que lo deseable y, a igual peso, lo que toma menos tiempo. */
export function queAprender(c: Pick<Calce, "exigencias">, conocidas: Iterable<string> = []): PasoAprender[] {
    const sabe = new Set(conocidas), peso = new Map<string, PasoAprender["pedida"]>();
    for (const x of c.exigencias) for (const id of x.faltan) {
        const antes = peso.get(id);
        if (!antes || PESO[x.tipo] > PESO[antes]) peso.set(id, x.tipo);
    }
    return [...peso].flatMap(([id, pedida]) => {
        const s = PORID.get(id);
        if (!s) return [];
        const base = s.cerca?.find((k) => sabe.has(k));
        return [{ id, nombre: s.nombre, horas: base ? Math.round(s.horas * 0.6) : s.horas, ...(s.guia ? { guia: s.guia } : {}), ...(base ? { base: nombreHabilidad(base) } : {}), pedida, practica: PRACTICA[s.grupo]! }];
    }).sort((a, b) => PESO[b.pedida] - PESO[a.pedida] || a.horas - b.horas);
}
