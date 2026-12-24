import { Pestanas } from "@/modules/admin/components/Pestanas";

/**
 * Secciones de Finanzas. El riel del panel solo tiene «Finanzas»; sin esta fila, Reportes, Recurrentes,
 * Configuración y el asistente quedaban sin enlace desde el resumen.
 */
const SECCIONES = [
    { nombre: "Resumen", href: "/admin/finance" },
    { nombre: "Transacciones", href: "/admin/finance/transactions" },
    { nombre: "Cuentas", href: "/admin/finance/accounts" },
    { nombre: "Categorías", href: "/admin/finance/categories" },
    { nombre: "Presupuestos", href: "/admin/finance/budgets" },
    { nombre: "Metas", href: "/admin/finance/goals" },
    { nombre: "Recurrentes", href: "/admin/finance/recurring" },
    { nombre: "Recordatorios", href: "/admin/finance/reminders" },
    { nombre: "Reportes", href: "/admin/finance/reports" },
    { nombre: "Asistente", href: "/admin/finance/ai" },
    { nombre: "Configuración", href: "/admin/finance/settings" },
];

export function NavFinanzas() {
    return <Pestanas etiqueta="Secciones de Finanzas" secciones={SECCIONES} className="-mt-2 mb-8 max-w-[1180px]" />;
}
