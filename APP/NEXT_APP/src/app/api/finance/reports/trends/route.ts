import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permission-check";
import { claveDe, claveMes, limites, resumenDeMeses, totales, ultimosMeses } from "@/modules/finance/calculos";
import { prisma } from "@/lib/prisma";
import type { Role } from '@/generated/prisma/client';

export const dynamic = "force-dynamic";

// GET - Yearly trends and comparison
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
        const pedidos = Number(searchParams.get("months") ?? 12), months = Number.isInteger(pedidos) ? Math.min(60, Math.max(1, pedidos)) : 12;
        const lista = ultimosMeses(months), startDate = limites(lista[0]!).inicio, endDate = limites(lista.at(-1)!).fin;

        const transactions = await prisma.transaction.findMany({
            where: {
                userId: session.user.id,
                isDeleted: false,
                transactionDate: { gte: startDate, lte: endDate },
            },
            include: {
                category: { select: { id: true, name: true, icon: true, color: true } },
            },
            orderBy: { transactionDate: "asc" },
        });

        // Group by month
        const monthlyData = new Map<string, { income: number; expenses: number; balance: number; count: number }>();

        for (const m of lista) monthlyData.set(claveMes(m), { income: 0, expenses: 0, balance: 0, count: 0 });
        for (const t of transactions) {
            const month = monthlyData.get(claveDe(t.transactionDate));
            if (!month) continue;
            // Mover plata entre cuentas propias no es un gasto.
            if (t.type === "INCOME") month.income += t.amount;
            else if (t.type === "EXPENSE") month.expenses += t.amount;
            month.balance = month.income - month.expenses;
            month.count += 1;
        }

        // Convert to array with month names
        const monthNames = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
        const trendData = Array.from(monthlyData.entries()).map(([key, data]) => {
            const [y, m] = key.split("-").map(Number);
            return {
                key,
                year: y,
                month: m,
                monthName: monthNames[m - 1],
                label: `${monthNames[m - 1]} ${y}`,
                ...data,
            };
        });

        // Category trends over time
        const categoryTrends = new Map<string, Map<string, number>>();
        transactions
            .filter((t) => t.type === "EXPENSE")
            .forEach((t) => {
                const monthKey = claveDe(t.transactionDate);
                const catId = t.categoryId || "uncategorized";

                if (!categoryTrends.has(catId)) {
                    categoryTrends.set(catId, new Map());
                }
                const catMonth = categoryTrends.get(catId)!;
                catMonth.set(monthKey, (catMonth.get(monthKey) || 0) + t.amount);
            });

        // Get category info
        const categoryIds = Array.from(categoryTrends.keys()).filter((id) => id !== "uncategorized");
        const categories = await prisma.financeCategory.findMany({
            where: { id: { in: categoryIds } },
            select: { id: true, name: true, icon: true, color: true },
        });

        const categoryMap = new Map(categories.map((c: { id: string; name: string; icon: string; color: string | null }) => [c.id, c]));

        // Format category trends
        const categoryTrendData = Array.from(categoryTrends.entries())
            .map(([catId, monthData]) => {
                const category =
                    categoryMap.get(catId) || { id: "uncategorized", name: "Sin categoría", icon: "❓", color: "#6B7280" };
                const data = Array.from(monthlyData.keys()).map((monthKey) => ({
                    month: monthKey,
                    amount: monthData.get(monthKey) || 0,
                }));
                const total = data.reduce((sum, d) => sum + d.amount, 0);
                return { category, data, total };
            })
            .sort((a, b) => b.total - a.total)
            .slice(0, 8); // Top 8 categories

        const { ingresos, gastos } = totales(transactions), resumen = resumenDeMeses(trendData, claveMes(lista.at(-1)!));
        const destacado = (m: (typeof trendData)[number] | null) => (m ? { label: m.label, balance: m.balance } : null);

        return NextResponse.json({
            data: {
                period: { startDate, endDate, months },
                trendData,
                categoryTrends: categoryTrendData,
                summary: {
                    totalIncome: ingresos,
                    totalExpenses: gastos,
                    totalBalance: ingresos - gastos,
                    avgIncome: resumen.ingreso,
                    avgExpenses: resumen.gasto,
                    avgBalance: resumen.balance,
                    avgSavingsRate: resumen.ahorro,
                    monthsCounted: resumen.meses,
                },
                highlights: { bestMonth: destacado(resumen.mejor), worstMonth: destacado(resumen.peor) },
            },
        });
    } catch (error) {
        console.error("Error generating trends:", error);
        return NextResponse.json({ error: "Error al generar tendencias" }, { status: 500 });
    }
}
