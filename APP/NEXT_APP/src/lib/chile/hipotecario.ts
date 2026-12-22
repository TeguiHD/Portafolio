/**
 * Crédito hipotecario en UF con cuota fija (la forma habitual en Chile). La tasa mensual es la anual dividida en doce; hay
 * bancos que la convierten con la fórmula compuesta y la cuota les da unas centésimas menos.
 */
export interface Credito {
    /** Valor de la vivienda y pie, en UF. */
    valor: number; pie: number;
    /** Tasa anual en %, plazo en años, seguros (desgravamen, incendio y sismo) en UF al mes. */
    tasa: number; anios: number; seguros: number;
    /** Lo que se paga de más cada mes, y un abono único al terminar el año indicado. */
    extra?: number; abono?: number; abonoAnio?: number;
}
export interface AnioCredito { anio: number; interes: number; capital: number; saldo: number }
export interface ResultadoCredito { monto: number; cuota: number; dividendo: number; intereses: number; seguros: number; total: number; meses: number; tabla: AnioCredito[] }

/** La cuota fija que salda `monto` en `n` meses a la tasa mensual `i`. */
export const cuotaFija = (monto: number, i: number, n: number) => (i === 0 ? monto / n : (monto * i) / (1 - (1 + i) ** -n));

/** Mes a mes. Si se abona de más, la cuota se mantiene y el crédito termina antes: es lo que más intereses ahorra. */
export function calcularCredito(c: Credito): ResultadoCredito {
    const monto = Math.max(0, c.valor - c.pie), n = Math.round(c.anios * 12), i = c.tasa / 1200, cuota = monto ? cuotaFija(monto, i, n) : 0, tabla: AnioCredito[] = [];
    let saldo = monto, meses = 0, intereses = 0, anio: AnioCredito = { anio: 1, interes: 0, capital: 0, saldo: monto };
    while (saldo > 1e-9 && meses < n) {
        meses++;
        const interes = saldo * i, capital = Math.min(saldo, cuota - interes + (c.extra ?? 0) + (c.abono && meses === (c.abonoAnio ?? 1) * 12 ? c.abono : 0));
        saldo -= capital; if (saldo < 1e-7) saldo = 0;
        intereses += interes; anio.interes += interes; anio.capital += capital; anio.saldo = saldo;
        if (meses % 12 === 0 || !saldo) { tabla.push(anio); anio = { anio: anio.anio + 1, interes: 0, capital: 0, saldo }; }
    }
    const seguros = c.seguros * meses;
    return { monto, cuota, dividendo: cuota + c.seguros, intereses, seguros, total: monto + intereses + seguros, meses, tabla };
}

/** Cuánto se puede pedir con un dividendo máximo (sin seguros). */
export const montoPosible = (dividendo: number, tasa: number, anios: number) => { const i = tasa / 1200, n = Math.round(anios * 12); return dividendo <= 0 ? 0 : i === 0 ? dividendo * n : (dividendo * (1 - (1 + i) ** -n)) / i; };
