/**
 * Lo de PDF que no necesita la librería. Va aparte porque importar una sola de estas cosas desde «documento» hacía bajar 524 KB al entrar
 * a la página; lo vigila peso-logica.spec.ts.
 */
/** Por qué no se pudo abrir. «clave»: pide contraseña; «clave-mala»: la que se dio no es; «danado»: no es un PDF o viene cortado. */
export type FallaPdf = "clave" | "clave-mala" | "danado";
export class ErrorPdf extends Error {
    constructor(public readonly falla: FallaPdf) { super(falla); this.name = "ErrorPdf"; }
}

/** «1-3, 7, 10-» → páginas desde 0, en ese orden. Null si algo no se entiende o se sale del documento. */
export function leerRango(texto: string, total: number): number[] | null {
    const salida: number[] = [];
    for (const parte of texto.split(/[,;\s]+/).filter(Boolean)) {
        const m = /^(\d+)?(-)?(\d+)?$/.exec(parte);
        if (!m || (!m[1] && !m[3])) return null;
        const a = m[1] ? +m[1] : 1, b = m[2] ? (m[3] ? +m[3] : total) : a;
        if (a < 1 || b < 1 || a > total || b > total) return null;
        for (let i = a; a <= b ? i <= b : i >= b; i += a <= b ? 1 : -1) salida.push(i - 1);
    }
    return salida.length ? salida : null;
}
