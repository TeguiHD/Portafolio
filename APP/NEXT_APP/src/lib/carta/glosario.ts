import { plano } from "@/modules/ia/letra-chica/numeros";

/** Las palabras que más traban en una carta oficial, dichas en simple. Van en el orden en que conviene buscarlas: la más larga primero cuando una contiene a otra. */
const PALABRAS: [string, RegExp, string][] = [
    ["Bajo apercibimiento", /\b(?:bajo|con|el)\s+apercibimiento|\bapercibid[oa]/, "Advertencia: si no cumples, pasa lo que se indica a continuación."],
    ["Recurso de reposición", /\b(?:recurso\s+de\s+)?reposicion\b(?!\s+(?:de\s+)?(?:producto|stock))/, "Pedirle a la misma autoridad que cambie su decisión."],
    ["Recurso jerárquico", /\brecurso\s+jerarquico|\bjerarquico\s+en\s+subsidio/, "Pedirle a la autoridad de más arriba que revise la decisión."],
    ["En subsidio", /\ben\s+subsidio|\bsubsidiariamente/, "Por si lo primero que se pide se rechaza."],
    ["Dar traslado", /\btraslado\b(?!\s+(?:de\s+)?(?:pacientes?|personas?|domicilio|colegio))/, "El tribunal te da la palabra para responder a lo que pidió la otra parte."],
    ["En rebeldía", /\ben\s+rebeldia|\brebelde\b/, "El trámite sigue sin ti porque no respondiste o no fuiste."],
    ["Notificación por cédula", /\bpor\s+cedula\b/, "Aviso que un funcionario deja en tu domicilio, con copia de lo resuelto."],
    ["Embargo", /\bembarg\w+/, "Reservar bienes tuyos para pagar una deuda. Mientras dura, no los puedes vender."],
    ["Remate", /\bremate\b|\bsubasta/, "Venta pública de un bien para pagar una deuda."],
    ["Mérito ejecutivo", /\b(?:merito|titulo)\s+ejecutivo/, "Documento que permite cobrar en un juicio rápido, sin discutir antes si la deuda existe."],
    ["Mandamiento de ejecución", /\bmandamiento\b/, "Orden del tribunal para cobrar una deuda."],
    ["Prescripción", /\bprescri(?:pcion|t[oa]|be)/, "Ya no se puede cobrar o reclamar porque pasó el tiempo que fija la ley. En general hay que pedir que se declare."],
    ["Condonación", /\bcondona\w*/, "Perdonar una parte de lo que se debe, casi siempre intereses y multas."],
    ["Convenio de pago", /\bconvenio\s+de\s+pago/, "Acuerdo para pagar en cuotas."],
    ["Reajuste", /\breajust\w+/, "Actualizar un monto por el alza de los precios."],
    ["Costas", /\bcostas\b/, "Gastos del juicio, incluido el abogado de la otra parte si así se resuelve."],
    ["Descargos", /\bdescargos\b/, "Tu versión de los hechos, para defenderte antes de que decidan."],
    ["Infracción", /\binfraccion(?:es)?\b/, "Falta a una norma, que se castiga normalmente con una multa."],
    ["Incautación", /\bincautacion/, "Retiro de una cosa por orden de la autoridad."],
    ["Desahucio", /\bdesahuci\w+/, "Aviso de término de un contrato."],
    ["Lanzamiento", /\blanzamiento\b/, "Desalojo con la fuerza pública."],
    ["Restitución", /\brestitu\w+/, "Devolver algo, por ejemplo la casa arrendada."],
    ["Finiquito", /\bfiniquito/, "Documento con lo que se paga al terminar un trabajo."],
    ["Admisible", /\b(?:in)?admisib\w+/, "Si el trámite cumple los requisitos para ser revisado. No dice todavía quién tiene razón."],
    ["Ejecutoriada", /\bejecutoriad[oa]/, "Decisión que ya no se puede reclamar."],
    ["Oficio", /\bmediante\s+oficio|\boficio\s+(?:ord|n)/, "Carta formal entre autoridades o de una autoridad."],
    ["Resolución exenta", /\bresolucion(?:es)?\s+ex(?:enta|\.)/, "Decisión de un servicio público que rige sin pasar antes por la Contraloría."],
    ["UTM", /\bu\.?\s?t\.?\s?m\b\.?|\bunidad(?:es)?\s+tributarias?\s+mensual/, "Unidad en que se fijan multas e impuestos. Su valor cambia cada mes."],
    ["Mandatario", /\bmandatari[oa]|\bapoderad[oa]/, "Persona que autorizas para actuar por ti."],
];
export interface Palabra { termino: string; significa: string }

export function glosario(texto: string, maximo = 8): Palabra[] {
    const p = plano(texto); return PALABRAS.filter(([, r]) => r.test(p)).slice(0, maximo).map(([termino, , significa]) => ({ termino, significa }));
}
