/** CSV para planillas: escribirlo sin sorpresas y leerlo de vuelta igual. Las comillas siguen RFC 4180. */

function celda(valor: string): string {
    // Un texto que empieza con = + - @ se abriría como fórmula en una planilla. Un número negativo se deja como número.
    const seguro = /^[=+\-@\t\r]/.test(valor) && !/^-\d+([.,]\d+)?$/.test(valor) ? `'${valor}` : valor;
    return /[",;\n\r]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

/**
 * Con punto y coma (el separador de listas de Excel en español: con coma, Excel en Chile abre todo en una columna) y BOM
 * para que lea bien las tildes.
 */
export const escribirCsv = (filas: string[][]): string => `\uFEFF${filas.map((f) => f.map(celda).join(";")).join("\r\n")}\r\n`;

/** Las filas de un CSV, con el separador que traiga su primera línea. Un salto de línea dentro de comillas es parte del texto. */
export function leerCsv(texto: string): string[][] {
    const t = texto.replace(/^\uFEFF/, ""), primera = t.slice(0, t.search(/[\r\n]|$/)), sep = primera.includes(";") ? ";" : ",";
    const filas: string[][] = []; let fila: string[] = [], actual = "", dentro = false;
    const cerrarCelda = () => { fila.push(/^'[=+\-@\t\r]/.test(actual) ? actual.slice(1) : actual); actual = ""; };
    const cerrarFila = () => { cerrarCelda(); if (fila.length > 1 || fila[0]!.trim()) filas.push(fila); fila = []; };
    for (let i = 0; i < t.length; i++) {
        const c = t[i]!;
        if (dentro) { if (c !== '"') actual += c; else if (t[i + 1] === '"') { actual += '"'; i++; } else dentro = false; }
        else if (c === '"') dentro = true;
        else if (c === sep) cerrarCelda();
        else if (c === "\n") cerrarFila();
        else if (c !== "\r") actual += c;
    }
    if (actual || fila.length) cerrarFila();
    return filas;
}
