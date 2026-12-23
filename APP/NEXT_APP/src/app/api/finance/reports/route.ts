import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permission-check";
import { anterior, cambio, leerMes, limites, parte, totales } from "@/modules/finance/calculos";
import { formatCurrency } from "@/lib/currency";
import { prisma } from "@/lib/prisma";
import type { Role } from '@/generated/prisma/client';

export const dynamic = "force-dynamic";

// GET - Monthly report with insights
export async function GET(request: Request) {
    try {
        const session = await auth();
        if (!session?.user) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        const canView = await hasPermission(session.user.id, session.user.role as Role, "finance.reports.view");
        if (!canView) {
            return NextResponse.json({ error: "Sin permisos" }, { status: 403 });
        }

        const { searchParams } = new URL(request.url);
        const mes = leerMes(searchParams.get("year"), searchParams.get("month"));
        if (!mes) return NextResponse.json({ error: "El mes no es válido" }, { status: 400 });
        const { anio: year, mes: month } = mes;
        const { inicio: startDate, fin: endDate, dias: daysInMonth } = limites(mes);
        const previo = anterior(mes);

        // Current month transactions
        const currentTransactions = await prisma.transaction.findMany({
            where: {
                userId: session.user.id,
                isDeleted: false,
                transactionDate: { gte: startDate, lte: endDate },
            },
            include: {
                category: { select: { id: true, name: true, icon: true, color: true } },
            },
            orderBy: { transactionDate: "desc" },
        });

        // Previous month transactions
        const prevTransactions = await prisma.transaction.findMany({
            where: {
                userId: session.user.id,
                isDeleted: false,
                transactionDate: { gte: previo.inicio, lte: previo.fin },
            },
            include: {
                category: { select: { id: true, name: true, icon: true, color: true } },
            },
        });

        // Calculate totals
        const { ingresos: currentIncome, gastos: currentExpenses } = totales(currentTransactions);
        const { ingresos: prevIncome, gastos: prevExpenses } = totales(prevTransactions);

        // By category
        const expensesByCategory = new Map<string, { category: { id: string; name: string; icon: string | null; color: string | null }; amount: number; count: number }>();
        currentTransactions
            .filter((t) => t.type === "EXPENSE")
            .forEach((t) => {
                const catId = t.categoryId || "uncategorized";
                const existing = expensesByCategory.get(catId) || {
                    category: t.category || { id: "uncategorized", name: "Sin categoría", icon: "❓", color: "#6B7280" },
                    amount: 0,
                    count: 0,
                };
                existing.amount += t.amount;
                existing.count += 1;
                expensesByCategory.set(catId, existing);
            });

        const prevExpensesByCategory = new Map<string, number>();
        prevTransactions
            .filter((t) => t.type === "EXPENSE")
            .forEach((t) => {
                const catId = t.categoryId || "uncategorized";
                prevExpensesByCategory.set(catId, (prevExpensesByCategory.get(catId) || 0) + t.amount);
            });

        // Category comparison with delta
        const categoryBreakdown = Array.from(expensesByCategory.entries())
            .map(([catId, data]) => {
                const prevAmount = prevExpensesByCategory.get(catId) || 0;
                return {
                    ...data,
                    prevAmount,
                    delta: cambio(data.amount, prevAmount),
                    percentage: Math.round(parte(data.amount, currentExpenses) * 10) / 10,
                };
            })
            .sort((a, b) => b.amount - a.amount);

        // Daily spending for chart
        const dailySpending = new Map<string, { income: number; expense: number }>();
        for (let d = 1; d <= daysInMonth; d++) {
            const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            dailySpending.set(dateKey, { income: 0, expense: 0 });
        }

        currentTransactions.forEach((t) => {
            const dateKey = t.transactionDate.toISOString().split("T")[0];
            const day = dailySpending.get(dateKey);
            if (day) {
                if (t.type === "INCOME") day.income += t.amount;
                else if (t.type === "EXPENSE") day.expense += t.amount;
            }
        });

        const dailyData = Array.from(dailySpending.entries()).map(([date, data]) => ({
            date,
            day: parseInt(date.split("-")[2]),
            ...data,
            balance: data.income - data.expense,
        }));

        // Top merchants
        const merchantSpending = new Map<string, { name: string; amount: number; count: number }>();
        currentTransactions
            .filter((t) => t.type === "EXPENSE" && t.merchant)
            .forEach((t) => {
                const existing = merchantSpending.get(t.merchant!) || { name: t.merchant!, amount: 0, count: 0 };
                existing.amount += t.amount;
                existing.count += 1;
                merchantSpending.set(t.merchant!, existing);
            });

        const topMerchants = Array.from(merchantSpending.values())
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 10);

        // Largest transactions
        const largestExpenses = currentTransactions
            .filter((t) => t.type === "EXPENSE")
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 5)
            .map((t) => ({
                id: t.id,
                amount: t.amount,
                date: t.transactionDate,
                merchant: t.merchant,
                category: t.category,
                description: t.description,
            }));

        // Generate insights
        const insights = generateInsights({
            currentExpenses,
            prevExpenses,
            categoryBreakdown,
            currentTransactions,
            dailyData,
            contra: previo.hasta ? "los mismos días del mes anterior" : "el mes anterior",
        });

        return NextResponse.json({
            data: {
                period: { year, month, startDate, endDate },
                summary: {
                    income: currentIncome,
                    expenses: currentExpenses,
                    balance: currentIncome - currentExpenses,
                    prevIncome,
                    prevExpenses,
                    incomeChange: cambio(currentIncome, prevIncome),
                    expenseChange: cambio(currentExpenses, prevExpenses),
                    // Un mes que va a medias se compara con los mismos días del anterior: hasta cuál.
                    comparedThrough: previo.hasta,
                    transactionCount: currentTransactions.length,
                },
                categoryBreakdown,
                dailyData,
                topMerchants,
                largestExpenses,
                insights,
            },
        });
    } catch (error) {
        console.error("Error generating report:", error);
        return NextResponse.json({ error: "Error al generar reporte" }, { status: 500 });
    }
}

interface CategoryBreakdownItem {
    category: {
        id: string;
        name: string;
        icon: string | null;
        color: string | null;
    };
    amount: number;
    count: number;
    prevAmount: number;
    delta: number;
    percentage: number;
}

interface TransactionForInsight {
    type: "INCOME" | "EXPENSE" | "TRANSFER";
    amount: number;
    merchant: string | null;
    description: string | null;
}

interface DailyDataItem {
    date: string;
    day: number;
    income: number;
    expense: number;
    balance: number;
}

interface InsightParams {
    currentExpenses: number;
    prevExpenses: number;
    categoryBreakdown: CategoryBreakdownItem[];
    currentTransactions: TransactionForInsight[];
    dailyData: DailyDataItem[];
    /** Con qué se compara: el mes anterior o sus mismos días. */
    contra: string;
}

function generateInsights(params: InsightParams): Array<{ type: string; icon: string; title: string; description: string; impact: "high" | "medium" | "low" | "info" }> {
    const insights = [];
    const { currentExpenses, prevExpenses, categoryBreakdown, currentTransactions, dailyData, contra } = params;

    // Insight 1: Overall spending change
    if (prevExpenses > 0) {
        const change = ((currentExpenses - prevExpenses) / prevExpenses) * 100;
        if (change > 20) {
            insights.push({
                type: "spending_increase",
                icon: "📈",
                title: "Gastos aumentaron significativamente",
                description: `Gastaste ${Math.abs(Math.round(change))} % más que en ${contra}. Revisa tus categorías principales.`,
                impact: "high" as const,
            });
        } else if (change < -15) {
            insights.push({
                type: "spending_decrease",
                icon: "🎉",
                title: "¡Excelente control de gastos!",
                description: `Redujiste tus gastos en ${Math.abs(Math.round(change))} % frente a ${contra}.`,
                impact: "low" as const,
            });
        }
    }

    // Insight 2: Category with highest increase
    const biggestIncrease = categoryBreakdown.find((c) => c.delta > 50 && c.prevAmount > 0);
    if (biggestIncrease) {
        insights.push({
            type: "category_spike",
            icon: "⚠️",
            title: `${biggestIncrease.category.name} aumentó ${Math.round(biggestIncrease.delta)} %`,
            description: `Esta categoría pasó de ${formatCurrency(biggestIncrease.prevAmount)} a ${formatCurrency(biggestIncrease.amount)}.`,
            impact: "medium" as const,
        });
    }

    // Insight 3: Small transactions (gastos hormiga)
    const smallTransactions = currentTransactions.filter((t) => t.type === "EXPENSE" && t.amount < 10000);
    const smallTotal = smallTransactions.reduce((sum, t) => sum + t.amount, 0);
    if (smallTransactions.length > 20 && smallTotal > 100000) {
        insights.push({
            type: "small_expenses",
            icon: "🐜",
            title: "Gastos hormiga detectados",
            description: `${smallTransactions.length} compras de menos de $10.000 suman ${formatCurrency(smallTotal)}.`,
            impact: "medium" as const,
        });
    }

    // El día más caro, si hay con qué compararlo: con uno o dos días de gasto, el mayor no dice nada.
    const conGasto = dailyData.filter((d) => d.expense > 0), maxDay = conGasto.reduce<DailyDataItem | null>((max, d) => (max && max.expense >= d.expense ? max : d), null);
    if (maxDay && conGasto.length >= 3 && maxDay.expense > currentExpenses * 0.25) {
        insights.push({
            type: "peak_day",
            icon: "📅",
            title: `El día más caro fue el ${maxDay.day}`,
            description: `Gastaste ${formatCurrency(maxDay.expense)}, el ${Math.round((maxDay.expense / currentExpenses) * 100)} % del mes.`,
            impact: "info" as const,
        });
    }

    // Una categoría que se lleva casi todo; si lo que manda es no tener categoría, lo útil es ponerla.
    const top = categoryBreakdown[0];
    if (top && top.percentage > 40) {
        const sin = top.category.id === "uncategorized";
        insights.push({
            type: sin ? "uncategorized" : "dominant_category",
            icon: top.category.icon || "📊",
            title: sin ? "Muchos gastos sin categoría" : `${top.category.name} se lleva la mayor parte`,
            description: sin ? `Son ${top.count === 1 ? "1 movimiento" : `${top.count} movimientos`} por ${formatCurrency(top.amount)}. Ponles una para ver en qué se va tu plata.` : `Es el ${Math.round(top.percentage)} % de tus gastos del mes.`,
            impact: "medium" as const,
        });
    }

    return insights.slice(0, 5); // Max 5 insights
}
