"use client";

import { formatCurrency } from "@/lib/currency";
import { CifrasFinanzas } from "./Piezas";
import { BAJA, SUBE } from "./estilos";

interface SummaryCardsProps {
    income: number;
    expenses: number;
    balance: number;
    incomeChange: number;
    expenseChange: number;
    transactionCount: number;
    /** Si el mes va a medias, hasta qué día se compara con el anterior. */
    comparedThrough?: number | null;
}

/** Con qué se compara un mes: con el anterior completo o, si va a medias, con sus mismos días. */
export const contraQue = (hasta?: number | null): string => (hasta ? (hasta === 1 ? "el día 1 del mes anterior" : `los días 1 al ${hasta} del mes anterior`) : "el mes anterior");

/** Variación frente al mes anterior; `bueno` dice si subir es una buena noticia (ingresos) o mala (gastos). */
function Variacion({ valor, bueno, hasta }: { valor: number; bueno: "subir" | "bajar"; hasta?: number | null }) {
    if (valor === 0) return null;
    const mejora = bueno === "subir" ? valor > 0 : valor < 0;
    return (
        <span className={mejora ? SUBE : BAJA}>
            <span aria-hidden="true">{valor > 0 ? "↑" : "↓"} </span>
            {Math.abs(valor)}&nbsp;% {valor > 0 ? "más" : "menos"} que {contraQue(hasta)}
        </span>
    );
}

export function SummaryCards({
    income,
    expenses,
    balance,
    incomeChange,
    expenseChange,
    transactionCount,
    comparedThrough,
}: SummaryCardsProps) {
    return (
        <CifrasFinanzas
            etiqueta="Resumen del mes"
            cifras={[
                { nombre: "Ingresos", valor: formatCurrency(income), nota: <Variacion valor={incomeChange} bueno="subir" hasta={comparedThrough} /> },
                { nombre: "Gastos", valor: formatCurrency(expenses), nota: <Variacion valor={expenseChange} bueno="bajar" hasta={comparedThrough} /> },
                {
                    nombre: balance >= 0 ? "Balance: ahorraste este mes" : "Balance: gastaste más de lo que ingresó",
                    valor: `${balance < 0 ? "−" : ""}${formatCurrency(Math.abs(balance))}`,
                    tono: balance < 0 ? "baja" : undefined,
                },
                { nombre: "Transacciones registradas", valor: transactionCount },
            ]}
        />
    );
}
