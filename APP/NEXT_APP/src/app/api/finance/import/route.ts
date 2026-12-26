import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/permission-check";
import { Prisma, Role, TransactionType, AccountType, BudgetPeriod } from '@/generated/prisma/client';
import { z } from "zod";
import { logger } from "@/lib/logger";
import { moverSaldos } from "../_lib/saldos";
import { convertir, type Movimiento } from "@/modules/finance/calculos";
import { tasaEntre } from "@/services/exchange-rate";
import { leerFechaPlanilla, leerMontoPlanilla, sinRepetidas, transaccionesDeCsv } from "@/modules/finance/planilla";

const importTransactionSchema = z.object({
    date: z.string(),
    type: z.enum(["INCOME", "EXPENSE", "TRANSFER", "Ingreso", "Gasto", "Transferencia"]),
    amount: z.union([z.number(), z.string()]),
    description: z.string().optional().nullable(),
    category: z.string().optional().nullable(),
    account: z.string().optional().nullable(),
    toAccount: z.string().optional().nullable(),
    currency: z.string().optional().default("CLP"),
    merchant: z.string().optional().nullable(),
    notes: z.string().optional().nullable(),
});

const importSchema = z.object({
    transactions: z.array(importTransactionSchema).optional(),
    accounts: z
        .array(
            z.object({
                name: z.string(),
                type: z.enum(["CHECKING", "SAVINGS", "CASH", "CREDIT", "INVESTMENT", "OTHER"]).optional(),
                currency: z.string().optional(),
                initialBalance: z.number().optional(),
                color: z.string().optional().nullable(),
                icon: z.string().optional().nullable(),
            })
        )
        .optional(),
    categories: z
        .array(
            z.object({
                name: z.string(),
                icon: z.string().optional(),
                color: z.string().optional().nullable(),
                type: z.enum(["INCOME", "EXPENSE"]),
                keywords: z.array(z.string()).optional(),
            })
        )
        .optional(),
    budgets: z
        .array(
            z.object({
                name: z.string(),
                amount: z.number(),
                period: z.enum(["WEEKLY", "BIWEEKLY", "MONTHLY", "QUARTERLY", "YEARLY"]).optional(),
                category: z.string().optional().nullable(),
                periodStart: z.string(),
                periodEnd: z.string().optional().nullable(),
            })
        )
        .optional(),
    goals: z
        .array(
            z.object({
                name: z.string(),
                targetAmount: z.number(),
                currentAmount: z.number().optional(),
                deadline: z.string().optional().nullable(),
                color: z.string().optional().nullable(),
                icon: z.string().optional().nullable(),
            })
        )
        .optional(),
});

/** Lo que ve la persona dice qué fila no entró; el detalle (que nombra tablas y columnas) queda en el registro del servidor. */
function noEntro(fila: string, err: unknown): string {
    console.error("[Importar] Fila rechazada:", err instanceof Error ? err.message.slice(0, 500) : err);
    return `${fila}: no se pudo guardar. Revisa sus datos.`;
}

// POST /api/finance/import - Import financial data
export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        const canManage = await hasPermission(session.user.id, session.user.role as Role, "finance.manage");
        if (!canManage) {
            return NextResponse.json({ error: "Sin permisos" }, { status: 403 });
        }

        const contentType = request.headers.get("content-type") || "";
        const userId = session.user.id;

        let data: unknown;

        if (contentType.includes("multipart/form-data")) {
            // Handle file upload
            const formData = await request.formData();
            const file = formData.get("file") as File;
            if (!file) {
                return NextResponse.json({ error: "Archivo requerido" }, { status: 400 });
            }

            // Security: Prevent DoS by limiting file size (Max 10MB)
            const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
            if (file.size > MAX_FILE_SIZE) {
                return NextResponse.json({ error: "El archivo excede el límite de 10MB" }, { status: 413 });
            }

            const text = await file.text();
            const filename = file.name.toLowerCase();

            if (filename.endsWith(".csv")) {
                data = { transactions: transaccionesDeCsv(text) };
            } else if (filename.endsWith(".json")) {
                try {
                    data = JSON.parse(text);
                } catch {
                    return NextResponse.json({ error: "Archivo JSON inválido o malformado" }, { status: 400 });
                }
            } else {
                return NextResponse.json({ error: "Formato no soportado. Use CSV o JSON" }, { status: 400 });
            }
        } else {
            data = await request.json();
        }

        const validation = importSchema.safeParse(data);
        if (!validation.success) {
            return NextResponse.json(
                { error: "Datos inválidos" },
                { status: 400 }
            );
        }

        const importedData = validation.data;
        const results = {
            accounts: { imported: 0, skipped: 0, errors: [] as string[] },
            categories: { imported: 0, skipped: 0, errors: [] as string[] },
            transactions: { imported: 0, skipped: 0, errors: [] as string[] },
            budgets: { imported: 0, skipped: 0, errors: [] as string[] },
            goals: { imported: 0, skipped: 0, errors: [] as string[] },
        };

        // Get default currency
        const defaultCurrency = await prisma.currency.findFirst({ where: { code: "CLP" } });
        if (!defaultCurrency) {
            return NextResponse.json({ error: "Moneda CLP no configurada" }, { status: 500 });
        }

        // 1. Import Accounts
        if (importedData.accounts) {
            for (const acc of importedData.accounts) {
                try {
                    const existing = await prisma.financeAccount.findUnique({
                        where: { userId_name: { userId, name: acc.name } },
                    });

                    if (existing) {
                        results.accounts.skipped++;
                        continue;
                    }

                    // En pesos, igual que las que se crean en el panel (accounts/route.ts).
                    if (acc.currency && acc.currency !== "CLP") {
                        results.accounts.skipped++;
                        results.accounts.errors.push(`Cuenta «${acc.name.slice(0, 40)}»: las cuentas son en pesos y esta viene en ${acc.currency.slice(0, 8)}`);
                        continue;
                    }

                    await prisma.financeAccount.create({
                        data: {
                            userId,
                            name: acc.name,
                            type: (acc.type as AccountType) || "CHECKING",
                            currencyId: defaultCurrency.id,
                            initialBalance: acc.initialBalance || 0,
                            currentBalance: acc.initialBalance || 0,
                            color: acc.color,
                            icon: acc.icon,
                        },
                    });
                    results.accounts.imported++;
                } catch (err) {
                    results.accounts.errors.push(noEntro(`Cuenta "${acc.name}"`, err));
                }
            }
        }

        // 2. Import Categories
        if (importedData.categories) {
            for (const cat of importedData.categories) {
                try {
                    const existing = await prisma.financeCategory.findFirst({
                        where: { userId, name: cat.name, type: cat.type as TransactionType },
                    });

                    if (existing) {
                        results.categories.skipped++;
                        continue;
                    }

                    await prisma.financeCategory.create({
                        data: {
                            userId,
                            name: cat.name,
                            icon: cat.icon || "📁",
                            color: cat.color,
                            type: cat.type as TransactionType,
                            keywords: cat.keywords || [],
                        },
                    });
                    results.categories.imported++;
                } catch (err) {
                    results.categories.errors.push(noEntro(`Categoría "${cat.name}"`, err));
                }
            }
        }

        // Get user's accounts and categories for transaction mapping
        const accounts = await prisma.financeAccount.findMany({ where: { userId, isActive: true } });
        const categories = await prisma.financeCategory.findMany({
            where: { OR: [{ userId }, { userId: null }] },
        });
        const defaultAccount = accounts.find((a) => a.isDefault) || accounts[0];

        // 3. Transacciones: primero se entienden todas, después se descartan las que ya están y el resto entra por lotes.
        if (importedData.transactions?.length) {
            const r = results.transactions, monedas = new Map((await prisma.currency.findMany({ select: { id: true, code: true } })).map((m) => [m.id, m.code]));
            const cuentaDe = new Map(accounts.map((a) => [a.name.toLowerCase(), a])), listas: (Prisma.TransactionCreateManyInput & Movimiento)[] = [];
            const omitir = (motivo: string) => { r.skipped++; if (r.errors.length < 20) r.errors.push(motivo); };
            // Cada tasa se pide una sola vez por archivo.
            const tasas = new Map<string, ReturnType<typeof tasaEntre>>(), tasaDe = (de: string, a: string) => { const k = `${de}>${a}`; if (!tasas.has(k)) tasas.set(k, tasaEntre(de, a)); return tasas.get(k)!; };
            for (const tx of importedData.transactions) {
                const escrito: TransactionType = tx.type === "Ingreso" || tx.type === "INCOME" ? "INCOME" : tx.type === "Gasto" || tx.type === "EXPENSE" ? "EXPENSE" : "TRANSFER";
                const cual = (tx.description || tx.merchant || tx.date).slice(0, 60), account = tx.account ? cuentaDe.get(tx.account.toLowerCase()) : defaultAccount;
                const amount = typeof tx.amount === "string" ? leerMontoPlanilla(tx.amount) : tx.amount, dia = leerFechaPlanilla(tx.date);
                if (!account) { omitir(tx.account ? `«${cual}»: no existe la cuenta «${tx.account.slice(0, 40)}»` : `«${cual}»: primero crea una cuenta`); continue; }
                if (amount === null || !Number.isFinite(amount)) { omitir(`«${cual}»: no se entiende el monto «${String(tx.amount).slice(0, 40)}»`); continue; }
                if (!dia) { omitir(`«${cual}»: no se entiende la fecha «${tx.date.slice(0, 40)}»`); continue; }
                const destino = escrito === "TRANSFER" && tx.toAccount ? cuentaDe.get(tx.toAccount.toLowerCase()) : undefined;
                if (escrito === "TRANSFER" && tx.toAccount && (!destino || destino.id === account.id)) { omitir(`«${cual}»: ${destino ? "la cuenta de destino es la misma" : `no existe la cuenta «${tx.toAccount.slice(0, 40)}»`}`); continue; }
                // Sin una cuenta propia de destino no es un traspaso: es plata que salió o que entró, y lo dice el signo.
                const type: TransactionType = escrito === "TRANSFER" && !destino ? (amount < 0 ? "EXPENSE" : "INCOME") : escrito;
                const suya = monedas.get(account.currencyId) ?? "CLP", moneda = /^(clp\$?|pesos?|\$)$/i.test(tx.currency.trim()) ? "CLP" : tx.currency.trim().toUpperCase(), t = await tasaDe(moneda, suya);
                if ("error" in t) { omitir(`«${cual}»: ${t.error}`); continue; }
                const nombre = tx.category?.toLowerCase(), convertida = moneda !== suya;
                listas.push({
                    userId, type, accountId: account.id, toAccountId: destino?.id ?? null, transactionDate: new Date(dia), source: "import",
                    amount: convertida ? convertir(Math.abs(amount), t.tasa, suya) : Math.abs(amount), currencyId: account.currencyId,
                    ...(convertida ? { originalAmount: Math.abs(amount), originalCurrency: moneda, exchangeRate: t.tasa } : {}),
                    categoryId: nombre ? categories.find((c) => c.name.toLowerCase() === nombre && (c.type === type || type === "TRANSFER"))?.id : undefined,
                    description: tx.description || null, merchant: tx.merchant || null, notes: tx.notes || null,
                });
            }
            if (listas.length) {
                const [desde, hasta] = listas.reduce(([a, b], t) => { const f = +(t.transactionDate as Date); return [Math.min(a, f), Math.max(b, f)]; }, [Infinity, -Infinity]);
                const ya = await prisma.transaction.findMany({
                    where: { userId, isDeleted: false, transactionDate: { gte: new Date(desde), lte: new Date(hasta) } },
                    select: { accountId: true, toAccountId: true, type: true, amount: true, originalAmount: true, originalCurrency: true, description: true, transactionDate: true },
                });
                // Se compara lo que decía la planilla, no lo convertido: con la tasa de otro día la misma compra parecería nueva.
                const clave = (t: { accountId: string; toAccountId?: string | null; type: string; amount: number; originalAmount?: number | null; originalCurrency?: string | null; description?: string | null; transactionDate?: Date | string }) =>
                    JSON.stringify([t.accountId, t.toAccountId ?? "", t.type, t.originalAmount ?? t.amount, t.originalCurrency ?? "", t.description ?? "", +new Date(t.transactionDate!)]);
                const nuevas = sinRepetidas(ya.map(clave), listas, clave), repetidas = listas.length - nuevas.length;
                if (repetidas) { r.skipped += repetidas; r.errors.unshift(repetidas === 1 ? "1 ya estaba" : `${repetidas} ya estaban`); }
                // Los movimientos y los saldos entran juntos o no entra nada. Antes el saldo no se movía, y borrar uno importado sí lo descontaba.
                await prisma.$transaction(async (tx) => {
                    for (let i = 0; i < nuevas.length; i += 500) await tx.transaction.createMany({ data: nuevas.slice(i, i + 500) });
                    await moverSaldos(tx, nuevas, 1);
                }, { timeout: 60_000, maxWait: 10_000 });
                r.imported += nuevas.length;
            }
        }

        // 4. Import Budgets
        if (importedData.budgets) {
            for (const budget of importedData.budgets) {
                try {
                    const category = budget.category
                        ? categories.find((c) => c.name.toLowerCase() === budget.category!.toLowerCase())
                        : null;

                    await prisma.budget.create({
                        data: {
                            userId,
                            name: budget.name,
                            amount: budget.amount,
                            period: (budget.period as BudgetPeriod) || "MONTHLY",
                            categoryId: category?.id,
                            periodStart: new Date(budget.periodStart),
                            periodEnd: new Date(budget.periodEnd || new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)),
                        },
                    });
                    results.budgets.imported++;
                } catch (err) {
                    results.budgets.errors.push(noEntro(`Presupuesto "${budget.name}"`, err));
                }
            }
        }

        // 5. Import Goals
        if (importedData.goals) {
            for (const goal of importedData.goals) {
                try {
                    await prisma.savingsGoal.create({
                        data: {
                            userId,
                            name: goal.name,
                            targetAmount: goal.targetAmount,
                            currentAmount: goal.currentAmount || 0,
                            deadline: goal.deadline ? new Date(goal.deadline) : null,
                            color: goal.color,
                            icon: goal.icon,
                        },
                    });
                    results.goals.imported++;
                } catch (err) {
                    results.goals.errors.push(noEntro(`Meta "${goal.name}"`, err));
                }
            }
        }

        return NextResponse.json({
            success: true,
            results,
            summary: {
                totalImported:
                    results.accounts.imported +
                    results.categories.imported +
                    results.transactions.imported +
                    results.budgets.imported +
                    results.goals.imported,
                totalSkipped:
                    results.accounts.skipped +
                    results.categories.skipped +
                    results.transactions.skipped +
                    results.budgets.skipped +
                    results.goals.skipped,
            },
        });
    } catch (error) {
        logger.error("[Import POST] Error", error);
        return NextResponse.json({ error: "Error al importar datos" }, { status: 500 });
    }
}
