import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { anterior, cambio, limites, mesDeHoy, parte, totales } from "@/modules/finance/calculos";
import { fechaDia } from "@/modules/finance/fechas";
import { gastoDelPeriodo } from "../../_lib/presupuestos";
import { equivalenteMensual, tipoDeRecurrente } from "../../_lib/recurrentes";
import { hasPermission } from "@/lib/permission-check";
import { Role } from '@/generated/prisma/client';
import { analyzeFinancesWithAI, askFinanceQuestion, FinancialData } from "@/services/finance-ai";
import { z } from "zod";
import { logger } from "@/lib/logger";
import { cupoIa, SIN_CUPO_IA } from "@/lib/cupo-ia.server";

// POST /api/finance/ai/analyze - Get AI analysis of financial data
export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        const canAccess = await hasPermission(session.user.id, session.user.role as Role, "finance.view");
        if (!canAccess) {
            return NextResponse.json({ error: "Sin permisos" }, { status: 403 });
        }

        const cuerpo: unknown = await request.json().catch(() => null), body = (cuerpo && typeof cuerpo === "object" ? cuerpo : {}) as Record<string, unknown>;
        const action = body.action || "analyze";

        const userId = session.user.id;
        if (!(await cupoIa(userId, "finanzas")).allowed) return NextResponse.json({ error: SIN_CUPO_IA }, { status: 429 });

        // El mes en curso de Chile y los mismos días del anterior, sin lo que se borró.
        const now = new Date(), mes = mesDeHoy(now), actual = limites(mes), previo = anterior(mes, now);

        // Fetch all financial data
        const [transactions, prevTransactions, accounts, budgets, goals, recurring] = await Promise.all([
            prisma.transaction.findMany({
                where: { userId, isDeleted: false, transactionDate: { gte: actual.inicio, lte: actual.fin } },
                include: { category: true },
            }),
            prisma.transaction.findMany({
                where: { userId, isDeleted: false, transactionDate: { gte: previo.inicio, lte: previo.fin } },
                select: { type: true, amount: true },
            }),
            prisma.financeAccount.findMany({
                where: { userId, isActive: true },
            }),
            prisma.budget.findMany({
                where: { userId, isActive: true },
                include: { category: true },
            }),
            prisma.savingsGoal.findMany({
                where: { userId, isActive: true },
            }),
            prisma.recurringPayment.findMany({
                where: { userId, isActive: true },
                include: { category: { select: { type: true } } },
            }),
        ]);

        const { ingresos: income, gastos: expenses } = totales(transactions), antes = totales(prevTransactions);

        // Por categoría y tipo: mover plata entre cuentas propias no es ingreso ni gasto.
        const categoryMap = new Map<string, { name: string; amount: number; type: "INCOME" | "EXPENSE" }>();
        for (const t of transactions) {
            if (t.type === "TRANSFER") continue;
            const name = t.category?.name || "Sin categoría", llave = `${t.type}:${name}`, c = categoryMap.get(llave) ?? { name, amount: 0, type: t.type };
            c.amount += t.amount;
            categoryMap.set(llave, c);
        }
        const categories = [...categoryMap.values()].filter((c) => c.amount > 0).map((c) => ({ ...c, percentage: parte(c.amount, c.type === "EXPENSE" ? expenses : income) }));

        // Cada presupuesto se mide en su propio período: uno anual, contra lo gastado en el año.
        const budgetsWithUsage = await Promise.all(budgets.map(async (b) => {
            const { gastado } = await gastoDelPeriodo(userId, b);
            return { name: b.name || b.category?.name || "Presupuesto", amount: b.amount, spent: gastado, percentage: parte(gastado, b.amount) };
        }));

        // Lo fijo que sale cada mes; un sueldo recurrente es ingreso, no gasto.
        const monthlyRecurring = Math.round(recurring.filter((r) => tipoDeRecurrente(r.category) === "EXPENSE").reduce((sum, r) => sum + equivalenteMensual(r.amount, r.frequency), 0));

        const financialData: FinancialData = {
            period: {
                month: fechaDia(actual.inicio, { month: "long" }),
                year: mes.anio,
                through: previo.hasta,
            },
            totals: {
                income,
                expenses,
                balance: income - expenses,
            },
            categories,
            accounts: accounts.map((a) => ({
                name: a.name,
                balance: a.currentBalance,
                type: a.type,
            })),
            budgets: budgetsWithUsage,
            goals: goals.map((g) => ({
                name: g.name,
                target: g.targetAmount,
                current: g.currentAmount,
                percentage: parte(g.currentAmount, g.targetAmount),
            })),
            trends: {
                incomeChange: cambio(income, antes.ingresos),
                expenseChange: cambio(expenses, antes.gastos),
                savingsRate: parte(income - expenses, income),
            },
            recurringExpenses: monthlyRecurring,
        };

        if (action === "question") {
            // Handle specific question
            const questionSchema = z.object({
                question: z.string().min(5).max(500),
            });

            const validation = questionSchema.safeParse(body);
            if (!validation.success) {
                return NextResponse.json(
                    { error: "Pregunta inválida" },
                    { status: 400 }
                );
            }

            const result = await askFinanceQuestion(validation.data.question, financialData);
            return NextResponse.json(result);
        }

        // Full analysis
        const result = await analyzeFinancesWithAI(financialData);
        return NextResponse.json({
            ...result,
            data: financialData,
        });
    } catch (error) {
        logger.error("[AI Analysis] Error", error);
        return NextResponse.json({ error: "Error al analizar" }, { status: 500 });
    }
}
