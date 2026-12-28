/**
 * Lo que se le saca a un CV antes de mostrárselo a la IA: correo, teléfono, RUT, direcciones de perfiles y la primera línea si parece
 * un nombre. La lectura no los necesita.
 */
const CORREO = /(?<![^\s@<>(),;])[^\s@<>(),;]{1,64}@[^\s@<>(),;]{1,255}\.[a-z]{2,}/gi, RUT = /\b\d{1,2}\.?\d{3}\.?\d{3}\s?-\s?[\dkK]\b/g, ENLACE = /\b(?:https?:\/\/|www\.)\S+|\b(?:linkedin|github)\.com\/\S+/gi;
const TELEFONO = /(?:\+\s?56[\s().-]*)?(?:\(?\b9\)?[\s.-]*)\d{4}[\s.-]?\d{4}\b|\+\d{1,3}[\s().-]*(?:\d[\s().-]*){7,12}/g;
const OFICIO = /ingenier|desarroll|program|t[eé]cnic|analist|profesor|docente|enfermer|contador|abogad|administ|gerente|jef[ea]|asistente|vendedor|dise[ñn]ad|periodist|m[eé]dic|psic[oó]log|arquitect|operari|curr[ií]cul|vitae|experiencia|resumen|perfil|developer|engineer|manager/i;
const NOMBRE = /^\p{Lu}[\p{L}'’-]+(?:\s+(?:de|del|la|las|los|y|\p{Lu}[\p{L}'’-]*\.?)){1,5}$/u;

export function sinDatosPersonales(cv: string): string {
    const l = cv.replace(ENLACE, " ").replace(CORREO, " ").replace(RUT, " ").replace(TELEFONO, " ").split("\n"), i = l.findIndex((x) => x.trim());
    if (i >= 0) { const p = l[i]!.trim().replace(/\s+/g, " "); if (p.length <= 70 && !OFICIO.test(p) && (NOMBRE.test(p) || /^[\p{Lu}\s.'’-]{5,}$/u.test(p))) l.splice(i, 1); }
    return l.join("\n");
}
