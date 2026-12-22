import { DECISIONES, type Decision } from "@/lib/empleos/calce";
import { pesos } from "@/lib/chile/indicadores";
import type { SueldoComparado } from "@/services/empleos/datos";

/** Piezas chicas que comparten las pantallas de Postulaciones. Sin estado: sirven en el servidor y en el navegador. */
const COLOR: Record<Decision, string> = { postula: "text-emerald-400", adapta: "text-[var(--txt)]", aprende: "text-amber-400", pasa: "text-[var(--mut)]" };

export const esDecision = (v: string | null | undefined): v is Decision => !!v && Object.hasOwn(DECISIONES, v);

export function TextoDecision({ decision, className = "" }: { decision: string | null | undefined; className?: string }) {
    if (!esDecision(decision)) return null;
    return <span className={`font-semibold ${COLOR[decision]} ${className}`}>{DECISIONES[decision]}</span>;
}

const signo = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}`;
export const rango = (a: number, b: number) => (Math.abs(a - b) < 1000 ? pesos(b) : `${pesos(a)} a ${pesos(b)}`);

/** «$1.450.000 a $1.700.000 líquidos» y cuánto cambia frente al sueldo de hoy. */
export function Liquido({ c, soloCambio = false }: { c: SueldoComparado | null; /** El monto ya está escrito al lado, en líquido y pesos. */ soloCambio?: boolean }) {
    if (!c) return null;
    const { liquido: l, cambio: m } = c, redondo = (n: number) => Math.round(n / 1000) * 1000;
    return (
        <>
            {!soloCambio && <><span className="tabular-nums">{rango(redondo(l.min), redondo(l.max))}</span> líquidos{l.vinculo === "honorarios" ? " a honorarios" : ""}{m ? " " : ""}</>}
            {m && (
                <span className={`whitespace-nowrap font-semibold tabular-nums ${m.pctMax < 0 ? "text-red-400" : m.pctMin >= 0 ? "text-emerald-400" : "text-amber-400"}`}>
                    {m.pctMin === m.pctMax ? `${signo(m.pctMax)} %` : `${signo(m.pctMin)} a ${signo(m.pctMax)} %`}
                    <span className={soloCambio ? "font-normal text-[var(--mut)]" : "sr-only"}> frente a tu sueldo de hoy</span>
                </span>
            )}
        </>
    );
}

/** ¿El sueldo escrito ya es el líquido en pesos? Entonces no se repite al lado. */
export const yaEsLiquido = (s: { moneda: string; liquido: boolean; periodo: string } | null) => !!s && s.moneda === "CLP" && s.liquido && s.periodo === "MES";

export function hace(fecha: Date | string | null, hoy = Date.now()): string {
    if (!fecha) return "";
    const d = Math.floor((hoy - new Date(fecha).getTime()) / 86_400_000);
    return d <= 0 ? "hoy" : d === 1 ? "ayer" : d < 31 ? `hace ${d} días` : d < 61 ? "hace un mes" : `hace ${Math.floor(d / 30)} meses`;
}

export function Encabezado({ titulo, children }: { titulo: string; children: React.ReactNode }) {
    return (
        <div>
            <h2 className="text-xl font-semibold text-[var(--txt)]">{titulo}</h2>
            <p className="mt-1 max-w-[68ch] text-sm text-[var(--mut)]">{children}</p>
        </div>
    );
}
