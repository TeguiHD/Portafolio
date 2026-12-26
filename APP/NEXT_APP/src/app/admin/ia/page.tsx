import type { Metadata } from "next";
import { verifySuperAdmin } from "@/lib/auth/dal";
import { verClave } from "@/lib/ia-propia/claves.server";
import { gastado, gastoDelMes, leerAjustes } from "@/lib/ia-propia/index.server";
import { dolares, NOMBRE_USO, type UsoIA } from "@/lib/ia-propia/modelos";
import { AjustesDeIA } from "@/modules/admin/ia/Ajustes";
import { Claves } from "@/modules/admin/ia/Claves";
import { TITULO } from "../jobs/estilos";
import "@/modules/admin/ia/ia.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "IA" };

export default async function IA() {
    await verifySuperAdmin();
    const [ajustes, claude, openai, g, usos] = await Promise.all([leerAjustes(), verClave("claude"), verClave("openai"), gastado(), gastoDelMes()]);
    const cuentas = [["Hoy", g.dia, ajustes.topeDia], ["Este mes", g.mes, ajustes.topeMes]] as const;
    return (
        <div className="ia-panel space-y-10">
            <header>
                <h1 className="ad-titulo">IA</h1>
                <p className="mt-1 max-w-[62ch] text-[var(--mut)]">Con tu clave de Claude o de ChatGPT, las tareas del panel las responde ese servicio. Sin clave, o cuando se llega al tope, sigue la IA gratis de siempre.</p>
            </header>

            <Claves iniciales={{ claude, openai }} />

            <section aria-labelledby="gasto">
                <h2 id="gasto" className={`${TITULO} mb-2`}>Lo que has gastado</h2>
                <dl className="ia-cuentas">
                    {cuentas.map(([n, v, tope]) => (
                        <div key={n}>
                            <dt>{n}</dt>
                            <dd><strong>{dolares(v)}</strong> de {dolares(tope * 1e6)}<meter min={0} max={Math.max(tope * 1e6, 1)} value={Math.min(v, tope * 1e6)} aria-label={`${n}: ${dolares(v)} de ${dolares(tope * 1e6)}`} /></dd>
                        </div>
                    ))}
                </dl>
                {usos.length > 0 && (
                    <table className="ia-usos">
                        <thead><tr><th scope="col">Para qué, este mes</th><th scope="col">Consultas</th><th scope="col">Gasto</th></tr></thead>
                        <tbody>{usos.map((u) => <tr key={u.uso}><th scope="row">{NOMBRE_USO[u.uso as UsoIA] ?? "Pruebas de la clave"}</th><td>{u.consultas.toLocaleString("es-CL")}</td><td>{dolares(u.costo)}</td></tr>)}</tbody>
                    </table>
                )}
            </section>

            <AjustesDeIA inicial={ajustes} />
        </div>
    );
}
