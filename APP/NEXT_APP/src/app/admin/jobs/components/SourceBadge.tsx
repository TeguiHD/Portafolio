import { SOURCE_LABELS } from "../types";

/** Portal de origen de la vacante: su nombre, como un dato más. */
export function SourceBadge({ source }: { source: string }) {
    const label = SOURCE_LABELS[source] || source;

    return (
        <span className="text-[13px] text-[var(--mut)]">
            {label}
        </span>
    );
}
