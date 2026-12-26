import { scoreColor } from "../utils";

/** Cuánto calza el CV con la oferta: el número, sin caja ni color (el ajuste ya se dice con palabras). */
export function ScoreBadge({
    score,
    size = "sm",
    showLabel = false,
}: {
    score: number | null | undefined;
    size?: "xs" | "sm" | "md";
    showLabel?: boolean;
}) {
    if (score === null || score === undefined) {
        return (
            <span className="text-[13px] text-[var(--mut)]">
                Sin análisis
            </span>
        );
    }

    const style = scoreColor(score);
    const sizeClasses = {
        xs: "text-[13px]",
        sm: "text-sm",
        md: "text-base",
    }[size];

    return (
        <span
            className={`inline-flex items-center gap-1 whitespace-nowrap font-semibold tabular-nums text-[var(--txt)] ${sizeClasses}`}
        >
            <span>{Math.round(score)}%{showLabel ? "," : ""}</span>
            <span className={showLabel ? "font-medium" : "sr-only"}>
                {showLabel ? "ajuste " : "de coincidencia, ajuste "}
                {style.label.toLowerCase()}
            </span>
        </span>
    );
}
