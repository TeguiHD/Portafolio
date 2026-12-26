import type { ReactNode } from "react";

const TONO = { atencion: "bg-amber-500/10 text-amber-400", mal: "bg-red-500/10 text-red-400" };

/** El estado de algo en una lista. Lo normal va como texto, y solo lo que pide hacer algo lleva color: si todo lleva insignia, ninguna avisa. */
export function Estado({ tono, children }: { tono?: keyof typeof TONO | null; children: ReactNode }) {
    return tono
        ? <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONO[tono]}`}>{children}</span>
        : <span className="whitespace-nowrap text-[13px] text-[var(--mut)]">{children}</span>;
}
