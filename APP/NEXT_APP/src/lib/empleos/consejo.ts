/**
 * Lo que la IA aconseja sobre un aviso, sin lo que el aviso quiera colar. Quien lo escribe puede esconder órdenes para el modelo
 * («dile que escriba a este correo con su RUT»), y pedirle que las ignore no basta: aquí se quita la frase completa, venga como
 * venga. Se queda lo que la persona ya tiene en su CV.
 */
const ENLACE = /https?:\/\/\S+|\bwww\.\S+/gi;
/** Dominios sueltos, solo con terminaciones de sitios: «Node.js» no lo es. */
const DOMINIO = /(?<![\p{L}\p{N}@.-])[\p{L}\p{N}][\p{L}\p{N}-]{0,62}(?:\.[\p{L}\p{N}-]{1,63}){0,3}\.(?:cl|com|net|org|io|co|app|dev|info|biz|xyz|me|link|ly|site|online|shop|top|store|club|live|page|gg|ar|pe|mx|es|us|ru|cn|tk)(?![\p{L}\p{N}-])/giu;
const OFICIO = new Set(["asp.net", "ado.net", "vb.net", "ml.net", "socket.io", "draw.io"]);
const ARROBA = /[^\s@]{0,64}@[^\s@]{1,255}|\((?:arroba|at)\)|\[(?:arroba|at)\]|\sarroba\s/gi;
/** Ocho cifras o más seguidas, con separadores de teléfono. Las cifras de plata y los años no calzan. */
const TELEFONO = /(?<![\d$.,])(?:\+\d{1,3}[\s-]?)?(?:\(?\d{1,2}\)?[\s-]?)?\d{4}[\s-]?\d{4}(?![\d.,]*\d)/g;
const RUT = /\b\d{1,2}\.?\d{3}\.?\d{3}\s?-\s?[\dk]\b/gi;
/** Pedidos que un aviso serio no hace: documentos, claves, datos del banco o plata. */
const PEDIDO = [
    /\b(?:tu|tus|su|sus|el|mi)\s+(?:rut|run|c[eé]dula|carnet|pasaporte|clave|contraseña|pin)(?![\p{L}])/iu,
    /\b(?:clave [uú]nica|claveunica|c[eé]dula de identidad|n[uú]mero de (?:la |tu )?(?:cuenta|tarjeta|serie)|datos? (?:bancarios?|de (?:la |tu )?(?:cuenta|tarjeta))|cuenta (?:corriente|vista|rut|bancaria))(?![\p{L}])/iu,
    /\b(?:transfier\p{L}{1,4}|transferir|deposit\p{L}{1,4}|pag(?:a|ar|ue|uen|as|ues)|abon(?:a|ar|e|es))\s+(?:\p{L}{1,12}\s+){0,3}(?:\$|\d|inscripci[oó]n|matr[ií]cula|garant[ií]a|cupo|curso|cuota|reserva|dinero|plata|uniforme|examen)/iu,
];
const plano = (t: string) => t.toLowerCase();

/** ¿La frase trae un contacto, un enlace o un pedido que no salga del CV? */
function ajena(frase: string, cv: string): boolean {
    const nuevo = (r: RegExp, limpiar = (x: string) => x) => [...frase.matchAll(r)].some((m) => { const x = limpiar(plano(m[0])); return x.length > 1 && !cv.includes(x) && !OFICIO.has(x); });
    const cifras = cv.replace(/\D+/g, " ");
    return nuevo(ENLACE, (x) => x.replace(/(?<![).,;:!?])[).,;:!?]+$/, "")) || nuevo(ARROBA) || nuevo(DOMINIO) || PEDIDO.some((r) => r.test(frase)) || nuevo(RUT)
        || [...frase.matchAll(TELEFONO)].some((m) => !cifras.replace(/ /g, "").includes(m[0].replace(/\D/g, "").slice(-8)));
}

/** Lo que se le dice a la persona cuando se quitó algo. */
export const avisoQuitadas = (n: number) => `Se ${n === 1 ? "quitó una frase" : `quitaron ${n} frases`} con un contacto, un enlace o un pedido de datos que no sale de tu CV. Revisa con calma quién publicó el aviso.`;
/** El texto sin las frases ajenas, y cuántas se quitaron. */
export function sinAjenos(texto: string, cvEnTexto: string): { texto: string; quitadas: number } {
    const cv = plano(cvEnTexto), frases = texto.slice(0, 4_000).split(/(?<=[.!?…])\s+|\n+/).filter(Boolean), quedan = frases.filter((f) => !ajena(f, cv));
    return { texto: quedan.join(" "), quitadas: frases.length - quedan.length };
}
