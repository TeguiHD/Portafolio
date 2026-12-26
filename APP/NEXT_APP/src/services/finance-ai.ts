/** Análisis de finanzas personales con la IA del panel. Las cuentas van con el nombre que les puso el dueño, sin números. */
import { z } from "zod";
import { AVISO_IA, leerJson, pedirIA } from "@/lib/ia-panel";

const FINANCE_SYSTEM_PROMPT = `Eres un asesor financiero personal experto. Analiza los datos financieros del usuario y proporciona consejos prácticos y personalizados.

REGLAS:
- Responde SIEMPRE en español de Chile
- Sé conciso pero útil
- Da consejos accionables y específicos
- Sin emojis ni signos de exclamación
- No inventes datos, solo analiza lo que se te proporciona
- Prioriza la seguridad financiera del usuario
- NO des consejos de inversión específicos, solo educación general

FORMATO DE RESPUESTA (JSON):
{
  "resumen": "Resumen ejecutivo de 1-2 oraciones",
  "puntuacion": 0-100,
  "puntos_fuertes": ["punto 1", "punto 2"],
  "areas_mejora": ["area 1", "area 2"],
  "consejos": [
    {"titulo": "Consejo 1", "descripcion": "Detalle", "prioridad": "alta|media|baja", "categoria": "ahorro|gastos|ingresos|deuda"},
    ...
  ],
  "alertas": ["alerta importante si existe"],
  "siguiente_paso": "Una acción concreta a tomar esta semana"
}`.trim();

export interface FinancialData {
    period: {
        month: string;
        year: number;
        /** Si el mes va a medias, hasta qué día se ha contado. */
        through?: number | null;
    };
    totals: {
        income: number;
        expenses: number;
        balance: number;
    };
    categories: Array<{
        name: string;
        amount: number;
        percentage: number;
        type: "INCOME" | "EXPENSE";
    }>;
    accounts: Array<{
        name: string;
        balance: number;
        type: string;
    }>;
    budgets?: Array<{
        name: string;
        amount: number;
        spent: number;
        percentage: number;
    }>;
    goals?: Array<{
        name: string;
        target: number;
        current: number;
        percentage: number;
    }>;
    trends?: {
        incomeChange: number;
        expenseChange: number;
        savingsRate: number;
    };
    recurringExpenses?: number;
}

export interface AnalysisResult {
    success: boolean;
    analysis?: {
        resumen: string;
        puntuacion: number;
        puntos_fuertes: string[];
        areas_mejora: string[];
        consejos: Array<{
            titulo: string;
            descripcion: string;
            prioridad: "alta" | "media" | "baja";
            categoria: "ahorro" | "gastos" | "ingresos" | "deuda";
        }>;
        alertas: string[];
        siguiente_paso: string;
    };
    error?: string;
    latencyMs: number;
}

const lista = z.array(z.string().max(400)).max(10).catch([]);
const formaAnalisis = z.object({
    resumen: z.string().min(1).max(1200),
    puntuacion: z.coerce.number().catch(0).transform((n) => Math.round(Math.min(100, Math.max(0, n)))),
    puntos_fuertes: lista, areas_mejora: lista, alertas: lista,
    consejos: z.array(z.object({
        titulo: z.string().max(200), descripcion: z.string().max(800),
        prioridad: z.enum(["alta", "media", "baja"]).catch("media"), categoria: z.enum(["ahorro", "gastos", "ingresos", "deuda"]).catch("gastos"),
    })).max(10).catch([]),
    siguiente_paso: z.string().max(600).catch(""),
});

export async function analyzeFinancesWithAI(data: FinancialData): Promise<AnalysisResult> {
    const inicio = Date.now();
    const r = await pedirIA({ uso: "finanzas", tarea: "texto", mensajes: [{ rol: "sistema", texto: FINANCE_SYSTEM_PROMPT }, { rol: "usuario", texto: buildAnalysisPrompt(data) }], maximo: 2500, temperatura: 0.3, esperaMs: 60_000 });
    const latencyMs = Date.now() - inicio;
    if (!r.ok) return { success: false, error: AVISO_IA[r.motivo], latencyMs };
    const e = formaAnalisis.safeParse(leerJson(r.texto));
    return e.success ? { success: true, analysis: e.data, latencyMs } : { success: false, error: "La IA no dio un análisis completo. Vuelve a intentarlo.", latencyMs };
}

function buildAnalysisPrompt(data: FinancialData): string {
    const formatMoney = (n: number) => `$${n.toLocaleString("es-CL")}`;

    let prompt = `Analiza mis finanzas personales de ${data.period.month} ${data.period.year}${data.period.through ? ` (el mes va en el día ${data.period.through}: las cifras son parciales)` : ""}:

RESUMEN DEL MES:
- Ingresos totales: ${formatMoney(data.totals.income)}
- Gastos totales: ${formatMoney(data.totals.expenses)}
- Balance: ${formatMoney(data.totals.balance)}
- Tasa de ahorro: ${data.totals.income > 0 ? ((data.totals.balance / data.totals.income) * 100).toFixed(1) : 0}%

GASTOS POR CATEGORÍA:`;

    data.categories
        .filter((c) => c.type === "EXPENSE")
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 8)
        .forEach((c) => {
            prompt += `\n- ${c.name}: ${formatMoney(c.amount)} (${c.percentage.toFixed(1)}%)`;
        });

    if (data.accounts.length > 0) {
        prompt += "\n\nCUENTAS:";
        data.accounts.forEach((a) => {
            prompt += `\n- ${a.name} (${a.type}): ${formatMoney(a.balance)}`;
        });
    }

    if (data.budgets && data.budgets.length > 0) {
        prompt += "\n\nPRESUPUESTOS:";
        data.budgets.forEach((b) => {
            const status = b.percentage > 100 ? "EXCEDIDO" : b.percentage > 80 ? "CASI LÍMITE" : "bien";
            prompt += `\n- ${b.name}: ${formatMoney(b.spent)}/${formatMoney(b.amount)} (${b.percentage.toFixed(0)}%) ${status}`;
        });
    }

    if (data.goals && data.goals.length > 0) {
        prompt += "\n\nMETAS DE AHORRO:";
        data.goals.forEach((g) => {
            prompt += `\n- ${g.name}: ${formatMoney(g.current)}/${formatMoney(g.target)} (${g.percentage.toFixed(0)}%)`;
        });
    }

    if (data.trends) {
        prompt += `\n\nTENDENCIAS VS ${data.period.through ? "LOS MISMOS DÍAS DEL MES ANTERIOR" : "MES ANTERIOR"}:
- Cambio en ingresos: ${data.trends.incomeChange > 0 ? "+" : ""}${data.trends.incomeChange.toFixed(1)}%
- Cambio en gastos: ${data.trends.expenseChange > 0 ? "+" : ""}${data.trends.expenseChange.toFixed(1)}%`;
    }

    if (data.recurringExpenses) {
        prompt += `\n\nGastos fijos mensuales: ${formatMoney(data.recurringExpenses)}`;
    }

    prompt += "\n\nProporciona un análisis completo con consejos personalizados para mejorar mi situación financiera.";

    return prompt;
}

// Quick analysis for specific questions
export async function askFinanceQuestion(
    question: string,
    context: FinancialData
): Promise<{ success: boolean; answer?: string; error?: string }> {
    const systemPrompt = `Eres un asesor financiero. Responde preguntas sobre finanzas personales de forma clara y concisa en español.
IMPORTANTE: Basa tu respuesta en los datos proporcionados. No inventes información.
Mantén la respuesta en 2-3 párrafos máximo.`;

    const contextSummary = `Datos del usuario:
- Ingresos: $${context.totals.income.toLocaleString()}
- Gastos: $${context.totals.expenses.toLocaleString()}
- Balance: $${context.totals.balance.toLocaleString()}
- Categorías principales: ${context.categories
                .filter((c) => c.type === "EXPENSE")
                .slice(0, 3)
                .map((c) => c.name)
                .join(", ")}`;

    const r = await pedirIA({ uso: "finanzas", tarea: "corto", mensajes: [{ rol: "sistema", texto: systemPrompt }, { rol: "usuario", texto: `${contextSummary}\n\nPregunta: ${question}` }], maximo: 700, temperatura: 0.4 });
    return r.ok ? { success: true, answer: r.texto } : { success: false, error: AVISO_IA[r.motivo] };
}
