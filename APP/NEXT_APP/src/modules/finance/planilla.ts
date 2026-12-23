import { leerCsv } from "@/lib/csv";

/** Lo que trae una planilla de banco o de Excel en Chile, llevado a como lo guarda Finanzas. Sin servidor, para poder probarlo. */

/**
 * «15.990» son quince mil novecientos noventa y no 15,99; «1.234,50» y «1234.50» son lo mismo. Con un solo separador
 * seguido de tres cifras, es de miles. Entre paréntesis o con menos, es negativo. Null si no es un monto.
 */
export function leerMontoPlanilla(texto: string): number | null {
    const t = texto.replace(/\u2212/g, "-").replace(/[\s$]|CLP|USD|US|EUR|UF/gi, "");
    const negativo = /^\(.+\)$/.test(t) || t.startsWith("-") || t.endsWith("-"), c = t.replace(/^\(|\)$|^[+-]|-$/g, "");
    if (!/^\d[\d.,]*$/.test(c)) return null;
    const punto = c.lastIndexOf("."), coma = c.lastIndexOf(",");
    let limpio: string;
    if (punto >= 0 && coma >= 0) limpio = punto > coma ? c.replace(/,/g, "") : c.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}([.,]\d{3})+$/.test(c)) limpio = c.replace(/[.,]/g, "");
    else limpio = c.replace(",", ".");
    const n = Number(limpio);
    return Number.isFinite(n) ? (negativo && n ? -n : n) : null;
}

/** «23-12-2026», «23/12/26» o «2026-12-23» → «2026-12-23». En Chile el día va primero. Null si no es una fecha. */
export function leerFechaPlanilla(texto: string): string | null {
    const t = texto.trim(), iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ].*)?$/.exec(t), cl = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?: .*)?$/.exec(t);
    const [a, m, d] = iso ? [+iso[1]!, +iso[2]!, +iso[3]!] : cl ? [cl[3]!.length === 2 ? 2000 + +cl[3]! : +cl[3]!, +cl[2]!, +cl[1]!] : [0, 0, 0];
    const f = new Date(Date.UTC(a, m - 1, d));
    return a >= 1990 && a <= 2100 && f.getUTCMonth() === m - 1 && f.getUTCDate() === d ? f.toISOString().slice(0, 10) : null;
}

const COLUMNA: Record<string, string> = {
    fecha: "date", date: "date", tipo: "type", type: "type", monto: "amount", amount: "amount", valor: "amount",
    descripcion: "description", description: "description", concepto: "description", detalle: "description", glosa: "description",
    categoria: "category", category: "category", cuenta: "account", account: "account", "cuenta destino": "toAccount", "cuenta de destino": "toAccount", destino: "toAccount", toaccount: "toAccount", moneda: "currency", currency: "currency",
    comercio: "merchant", merchant: "merchant", notas: "notes", notes: "notes", etiquetas: "tags", tags: "tags",
};

const TIPO: Record<string, string> = {
    ingreso: "INCOME", income: "INCOME", abono: "INCOME", deposito: "INCOME", credito: "INCOME",
    gasto: "EXPENSE", expense: "EXPENSE", egreso: "EXPENSE", cargo: "EXPENSE", debito: "EXPENSE", transferencia: "TRANSFER", transfer: "TRANSFER",
};
const plano = (x: string) => x.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** Las transacciones de un CSV, con sus columnas ya reconocidas. Si no dice el tipo (o no se conoce), lo dice el signo del monto. */
export function transaccionesDeCsv(texto: string): Record<string, unknown>[] {
    const [cabecera, ...filas] = leerCsv(texto); if (!cabecera) return [];
    const claves = cabecera.map((h) => COLUMNA[plano(h)] ?? plano(h));
    return filas.filter((f) => f.length === claves.length).flatMap((f) => {
        const tx: Record<string, unknown> = Object.fromEntries(claves.map((k, i) => [k, f[i]!.trim() || null]));
        if (!tx.date || !tx.amount) return [];
        const tipo = TIPO[plano(String(tx.type ?? ""))];
        // Entre cuentas propias solo si dice a cuál: en la cartola del banco, «transferencia» es plata que le pasaron o que pasó.
        tx.type = tipo && (tipo !== "TRANSFER" || tx.toAccount) ? tipo : (leerMontoPlanilla(String(tx.amount)) ?? 0) < 0 ? "EXPENSE" : "INCOME";
        tx.currency ??= "CLP";
        return [tx];
    });
}

/**
 * Las que faltan al importar por segunda vez la misma cartola. Se cuentan: dos cafés iguales el mismo día son dos, y si ya
 * hay uno guardado entra solo el otro.
 */
export function sinRepetidas<T>(guardadas: string[], nuevas: T[], clave: (t: T) => string): T[] {
    const quedan = new Map<string, number>();
    for (const k of guardadas) quedan.set(k, (quedan.get(k) ?? 0) + 1);
    return nuevas.filter((t) => { const k = clave(t), n = quedan.get(k) ?? 0; if (n) quedan.set(k, n - 1); return !n; });
}
