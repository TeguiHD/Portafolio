/**
 * Leer HTML y XML de terceros sin que el texto pueda trabar el servidor (ReDoS, CWE-1333).
 *
 * Una expresión como `<meta[^>]+…>` vuelve a recorrer el texto desde cada «<»: 64 KB de «<meta » sin cerrar tomaban minutos,
 * y mientras tanto el sitio no le respondía a nadie. Aquí las etiquetas se cortan en el siguiente «<» y los bloques se buscan
 * con `indexOf`, así que el trabajo crece igual que el texto.
 */

/** Las etiquetas de apertura con ese nombre, completas. */
export const etiquetas = (html: string, nombre: string): string[] => html.match(new RegExp(`<${nombre}(?=[\\s/>])[^<>]*>`, "gi")) ?? [];

/** El valor de un atributo, con comillas dobles, simples o sin comillas. */
export function atributo(etiqueta: string, nombre: string): string | null {
    const m = new RegExp(`\\s${nombre}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i").exec(etiqueta);
    return m ? (m[1] ?? m[2] ?? m[3] ?? "") : null;
}

/** Lo que hay dentro de cada `<nombre …>…</nombre>`, hasta `maximo`. Sin su cierre, no hay bloque ni se sigue buscando. */
export function bloques(texto: string, nombre: string, maximo = Infinity): { apertura: string; dentro: string }[] {
    const salida: { apertura: string; dentro: string }[] = [], bajo = texto.toLowerCase(), abre = `<${nombre.toLowerCase()}`, cierra = `</${nombre.toLowerCase()}>`;
    for (let i = 0; salida.length < maximo;) {
        i = bajo.indexOf(abre, i);
        if (i < 0) break;
        const sigue = bajo[i + abre.length];
        if (sigue === undefined || !/[\s/>]/.test(sigue)) { i += abre.length; continue; }
        const fin = bajo.indexOf(">", i), corte = fin < 0 ? -1 : bajo.indexOf(cierra, fin + 1);
        if (corte < 0) break;
        salida.push({ apertura: texto.slice(i, fin + 1), dentro: texto.slice(fin + 1, corte) });
        i = corte + cierra.length;
    }
    return salida;
}

/** Quita las etiquetas y deja un espacio en su lugar. */
export const sinEtiquetas = (html: string) => html.replace(/<[^<>]+>/g, " ");
