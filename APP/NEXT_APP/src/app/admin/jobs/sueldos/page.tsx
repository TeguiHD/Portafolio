import { Suspense } from "react";
import Link from "next/link";
import { requirePagePermission } from "@/lib/page-security";
import { prisma } from "@/lib/prisma";
import { brutoParaLiquido } from "@/lib/chile/sueldo";
import { fechaCL, pesos } from "@/lib/chile/indicadores";
import { escribirSueldo, percentil } from "@/lib/empleos/sueldo-oferta";
import { sueldoDe } from "@/services/empleos/analisis";
import { buscarOfertas } from "@/services/empleos/buscar";
import { baseSueldo, comparar, pagaEnChile, type BaseSueldo } from "@/services/empleos/datos";
import { BOTON_SEC, CAMPO, ENLACE, ETIQUETA, TITULO } from "../estilos";
import { Encabezado, Liquido } from "../components/Piezas";
import { FormSueldo } from "./FormSueldo";

export const dynamic = "force-dynamic";
const redondo = (n: number) => pesos(Math.round(n / 10_000) * 10_000);

export default async function SueldosPage({ searchParams }: { searchParams: Promise<{ rol?: string }> }) {
    const s = await requirePagePermission("jobs.vacancies.view"), userId = s.user.id, { rol } = await searchParams;
    const [base, vacantes] = await Promise.all([baseSueldo(userId), prisma.jobVacancy.findMany({ where: { userId, isActive: true }, orderBy: { updatedAt: "desc" }, take: 120 })]);
    const q = (typeof rol === "string" && rol.trim() ? rol.trim() : "full stack").slice(0, 80);
    const filas = vacantes.map((v) => { const dicho = sueldoDe(v); return { v, dicho, c: comparar(dicho, pagaEnChile(v, dicho), base) }; }).filter((f) => f.dicho).sort((a, b) => (b.c?.liquido.max ?? 0) - (a.c?.liquido.max ?? 0));
    return (
        <div className="space-y-12">
            <div className="space-y-6">
                <Encabezado titulo="Sueldos">Todo se lleva a pesos líquidos al mes para comparar de verdad: contrato en Chile con sus descuentos, y pagos desde afuera con la retención de honorarios.{base.fecha ? ` Dólar del ${fechaCL(base.fecha)} a ${pesos(base.cambio.dolar, 2)}.` : " Hoy no está disponible el dólar, así que los sueldos en otra moneda no se comparan."}</Encabezado>
                <FormSueldo key={`${base.actual}|${base.meta}`} actual={base.actual} meta={base.meta} />
            </div>

            <section aria-labelledby="mercado" className="space-y-4">
                <h3 id="mercado" className={TITULO}>Lo que se está pagando</h3>
                <form method="get" className="flex flex-col gap-3 border-t border-[var(--linea)] pt-4 sm:flex-row sm:items-end">
                    <div className="sm:w-80"><label htmlFor="rol" className={ETIQUETA}>Cargo</label><input id="rol" name="rol" type="search" defaultValue={q} required minLength={2} maxLength={80} className={CAMPO} /></div>
                    <button type="submit" className={BOTON_SEC}>Ver sueldos</button>
                </form>
                <Suspense key={q} fallback={<p role="status" className="text-[var(--mut)]">Juntando ofertas con sueldo publicado…</p>}><Mercado q={q} base={base} /></Suspense>
            </section>

            <section aria-labelledby="mias">
                <h3 id="mias" className={`${TITULO} mb-2`}>Tus ofertas guardadas</h3>
                {filas.length === 0 ? <p className="border-t border-[var(--linea)] py-4 text-[var(--mut)]">Ninguna de tus ofertas guardadas dice cuánto paga. <Link href="/admin/jobs/portales?q=full+stack&sueldo=1" className={`${ENLACE} underline`}>Buscar con sueldo publicado</Link></p> : (
                    <ul className="border-t border-[var(--linea)]">
                        {filas.map(({ v, dicho, c }) => (
                            <li key={v.id} className="grid gap-x-6 gap-y-1 border-b border-[var(--linea)] py-3 text-sm sm:grid-cols-2">
                                <p className="m-0"><Link href={`/admin/jobs/analysis?vacancyId=${v.id}`} className={`${ENLACE} font-semibold`}>{v.title}</Link><span className="block text-[var(--mut)]">{v.company}</span></p>
                                <p className="m-0 text-[var(--txt)] sm:text-right">{c ? <Liquido c={c} /> : "Sin comparar"}<span className="block text-[var(--mut)]">Dice {escribirSueldo(dicho!)}</span></p>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}

async function Mercado({ q, base }: { q: string; base: BaseSueldo }) {
    const { ofertas, fallaron } = await buscarOfertas(q);
    const grupo = (chile: boolean) => ofertas.flatMap((o) => {
        if ((o.empresaPais === "CL" || o.ubicaciones.includes("Chile")) !== chile) return [];
        const l = comparar(o.sueldo, chile, base)?.liquido;
        return l ? [(l.min + l.max) / 2] : [];
    });
    const filas = [["En Chile, con contrato", grupo(true)], ["Remoto para empresas de afuera, a honorarios", grupo(false)]] as const;
    const chile = filas[0][1], p50 = percentil(chile, 0.5), p75 = percentil(chile, 0.75);
    const piso = p50 ? Math.max(p50, (base.actual ?? 0) * 1.15) : null, techo = p75 && piso ? Math.max(p75, piso * 1.1, base.meta ?? 0) : null;
    const bruto = (l: number) => brutoParaLiquido(Math.round(l), { comisionAfp: 0.0115, salud: { tipo: "fonasa" }, contrato: "indefinido", noImponible: 0 }, base.parametros);
    return (
        <div className="space-y-5">
            <div role="region" aria-labelledby="mercado" tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-[var(--acento)]">
                <table className="w-full border-collapse text-left text-sm max-sm:text-[13px] sm:min-w-[34rem]">
                    <thead><tr className="border-y border-[var(--linea)] text-[var(--mut)]"><th scope="col" className="py-2 pr-4 font-medium">Líquido al mes</th><th scope="col" className="px-3 py-2 text-right font-medium max-sm:px-1.5">Lo bajo</th><th scope="col" className="px-3 py-2 text-right font-medium max-sm:px-1.5">Al medio</th><th scope="col" className="px-3 py-2 text-right font-medium max-sm:px-1.5">Lo alto</th><th scope="col" className="py-2 pl-3 text-right font-medium max-sm:hidden">Ofertas</th></tr></thead>
                    <tbody>{filas.map(([nombre, v]) => (
                        <tr key={nombre} className="border-b border-[var(--linea)]"><th scope="row" className="py-3 pr-4 font-normal text-[var(--txt)] max-sm:pr-1">{nombre}<span className="block text-[var(--mut)] sm:hidden">{v.length === 1 ? "1 oferta" : `${v.length} ofertas`}</span></th>
                            {[0.25, 0.5, 0.75].map((k) => <td key={k} className="px-3 py-3 text-right tabular-nums text-[var(--txt)] max-sm:px-1.5">{v.length >= 4 ? redondo(percentil(v, k)!) : <span className="text-[var(--mut)]">Pocos datos</span>}</td>)}
                            <td className="py-3 pl-3 text-right tabular-nums text-[var(--mut)] max-sm:hidden">{v.length}</td></tr>
                    ))}</tbody>
                </table>
            </div>
            <p className="max-w-[72ch] text-sm text-[var(--mut)]">Lo bajo deja un cuarto de las ofertas por debajo y lo alto, un cuarto por encima. Solo cuentan las que publican sueldo, que suelen ser las que mejor pagan.{fallaron.length ? ` No respondió ${fallaron.join(" ni ")}.` : ""}</p>
            {piso && techo && chile.length >= 4 && (
                <p className="max-w-[72ch] border-t border-[var(--linea)] pt-4 text-[var(--txt)]"><b className="font-semibold">Para negociar en Chile:</b> pide {redondo(techo)} líquidos y no bajes de {redondo(piso)}. En bruto son {redondo(bruto(techo))} y {redondo(bruto(piso))}.{base.actual && piso > (p50 ?? 0) ? " El piso es tu sueldo de hoy más 15 %: por menos, cambiarse no compensa el riesgo." : ""}</p>
            )}
        </div>
    );
}
