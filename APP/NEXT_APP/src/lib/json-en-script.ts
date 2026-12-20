/**
 * JSON para escribir dentro de <script>. JSON.stringify deja «</script>» tal cual dentro de un texto, y el navegador cierra
 * ahí la etiqueta: lo que siga se interpreta como HTML. Escapado así, el JSON dice lo mismo y no puede cerrar nada.
 */
const ESCAPES: Record<string, string> = { "<": "\\u003c", ">": "\\u003e", "\u2028": "\\u2028", "\u2029": "\\u2029" };

export function jsonParaScript(valor: unknown): string {
    return JSON.stringify(valor).replace(/[<>\u2028\u2029]/g, (c) => ESCAPES[c]!);
}
