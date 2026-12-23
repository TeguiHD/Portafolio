import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { convertir, netos, type Movimiento } from "@/modules/finance/calculos";
import { tasaEntre } from "@/services/exchange-rate";

/** Aplica (signo 1) o revierte (signo -1) lo que unos movimientos les hacen a los saldos. Siempre dentro de la misma transacción que los guarda. */
export async function moverSaldos(tx: Prisma.TransactionClient, movimientos: readonly Movimiento[], signo: 1 | -1) {
    // En el mismo orden siempre: dos transferencias cruzadas a la vez no se quedan esperando una a la otra.
    for (const [id, neto] of [...netos(movimientos, signo)].sort(([a], [b]) => (a < b ? -1 : 1)))
        await tx.financeAccount.update({ where: { id }, data: { currentBalance: { increment: neto } } });
}

export interface EnCuenta { amount: number; currencyId: string; originalAmount: number | null; originalCurrency: string | null; exchangeRate: number | null }

/**
 * Un movimiento se guarda en la moneda de su cuenta y conserva lo que se escribió: así el saldo, los presupuestos y los reportes
 * suman lo mismo. Antes US$100 le restaban $100 a la cuenta. Sin tasa no se inventa una: se dice y se escribe el monto a mano.
 */
export async function enMonedaDeCuenta(monto: number, currencyId: string, cuenta: { currencyId: string; currency: { code: string } }): Promise<EnCuenta | { error: string }> {
    const igual = { amount: monto, currencyId: cuenta.currencyId, originalAmount: null, originalCurrency: null, exchangeRate: null };
    if (currencyId === cuenta.currencyId) return igual;
    const moneda = await prisma.currency.findUnique({ where: { id: currencyId }, select: { code: true } });
    if (!moneda) return { error: "La moneda no es válida" };
    const t = await tasaEntre(moneda.code, cuenta.currency.code);
    if ("error" in t) return { error: `${t.error}. Escribe el monto en ${cuenta.currency.code}.` };
    const amount = convertir(monto, t.tasa, cuenta.currency.code);
    return amount > 0 ? { amount, currencyId: cuenta.currencyId, originalAmount: monto, originalCurrency: moneda.code, exchangeRate: t.tasa } : { error: `Ese monto no alcanza a ser nada en ${cuenta.currency.code}` };
}
