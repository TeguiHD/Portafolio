import { TECLAS } from "./idioma";

/** Una fila de teclas como se fueron marcando: borrar se ve como ⌫. `bien` marca cuáles calzan y `ya`, cuántas sonaron. */
export function Teclas({ titulo, teclas, bien, ya = Infinity, resumen }: { titulo: string; teclas: readonly number[]; bien?: readonly boolean[]; ya?: number; /** Para quien no ve la fila. */ resumen: string }) {
    const sale: { v: string; i: number; raro?: boolean }[] = []; let alta = false, tilde = false;
    teclas.forEach((n, i) => {
        const t = TECLAS[n]!; if (t === "^") { alta = true; return; } if (t === "´") { tilde = true; return; }
        let c = t; if (tilde && /[aeiou]/.test(c)) c = `${c}\u0301`.normalize("NFC"); if (alta) c = c.toUpperCase(); alta = tilde = false;
        if (c === " " && !sale.length) return; sale.push(c === "<" ? { v: "⌫", i, raro: true } : c === "\n" ? { v: "↵ ", i, raro: true } : { v: c, i });
    });
    return (
        <div className="td-fila">
            <h3>{titulo}</h3><p className="ia-oculto">{resumen}</p>
            <p className="td-teclas" aria-hidden="true">{sale.map(({ v, i, raro }) => <span key={i} data-raro={raro} data-mal={bien && !bien[i] ? "" : undefined} data-falta={i >= ya ? "" : undefined}>{v}</span>)}</p>
        </div>
    );
}
export const pct = (v: number) => `${Math.round(v * 100)} %`;
