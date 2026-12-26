"use client";

import { Estado } from "@/modules/admin/armazon/Estado";

type QuotationStatus = "DRAFT" | "PENDING" | "REVISION" | "APPROVED" | "REJECTED" | "COMPLETED";

interface QuotationStatusBadgeProps {
    status: QuotationStatus | string;
}

/** Solo dos estados piden hacer algo: el cliente pidió cambios, o la rechazó. */
const STATUS_CONFIG: Record<QuotationStatus, { label: string; tono?: "atencion" | "mal" }> = {
    DRAFT: { label: "Borrador" }, PENDING: { label: "Pendiente" }, REVISION: { label: "En revisión", tono: "atencion" },
    APPROVED: { label: "Aprobada" }, REJECTED: { label: "Rechazada", tono: "mal" }, COMPLETED: { label: "Completada" },
};

export default function QuotationStatusBadge({ status }: QuotationStatusBadgeProps) {
    const { label, tono } = STATUS_CONFIG[status as QuotationStatus] || STATUS_CONFIG.DRAFT;
    return <Estado tono={tono}>{label}</Estado>;
}

/**
 * Get available transitions for a given status
 */
export function getAvailableTransitions(currentStatus: QuotationStatus): QuotationStatus[] {
    const transitions: Record<QuotationStatus, QuotationStatus[]> = {
        DRAFT: ["PENDING"],
        PENDING: ["APPROVED", "REJECTED", "REVISION"],
        REVISION: ["PENDING"],
        APPROVED: ["COMPLETED"],
        REJECTED: [],
        COMPLETED: [],
    };
    return transitions[currentStatus] || [];
}

/**
 * Check if a status transition is valid
 */
export function isValidTransition(from: QuotationStatus, to: QuotationStatus): boolean {
    return getAvailableTransitions(from).includes(to);
}

export { STATUS_CONFIG };
export type { QuotationStatus };
