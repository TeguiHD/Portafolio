import Link from "next/link";
import { requirePagePermission } from "@/lib/page-security";
import { prisma } from "@/lib/prisma";
import { mapaDelCv, queAprender, type PasoAprender } from "@/lib/empleos/calce";
import { aCalce, calceDe, cargarCv } from "@/services/empleos/analisis";
import { Encabezado } from "../components/Piezas";
import { ENLACE, TITULO } from "../estilos";
import { Aprender, type PasoConEstado } from "./Aprender";

export const dynamic = "force-dynamic";

/** Lo que más piden las ofertas guardadas y el CV todavía no muestra. */
export default async function AprenderPage() {
    const s = await requirePagePermission("jobs.vacancies.view"), userId = s.user.id;
    const [cv, vacantes, metas] = await Promise.all([
        cargarCv(userId), prisma.jobVacancy.findMany({ where: { userId, isActive: true }, orderBy: { updatedAt: "desc" }, take: 60 }), prisma.jobLearning.findMany({ where: { userId } }),
    ]);
    const estados = new Map(metas.map((m) => [m.skill, m.status])), junto = new Map<string, PasoAprender & { ofertas: number; peso: number }>();
    if (cv) {
        const sabe = [...mapaDelCv(aCalce(cv)).keys()], PESO = { excluyente: 3, deseable: 1, funcion: 1 };
        for (const v of vacantes) for (const p of queAprender(calceDe(cv, v), sabe)) {
            const a = junto.get(p.id);
            if (!a) junto.set(p.id, { ...p, ofertas: 1, peso: PESO[p.pedida] });
            else { a.ofertas++; a.peso += PESO[p.pedida]; if (PESO[p.pedida] > PESO[a.pedida]) a.pedida = p.pedida; }
        }
    }
    // Rinde más lo que abre más puertas por cada hora de estudio.
    const orden = [...junto.values()].sort((a, b) => b.peso / Math.sqrt(b.horas) - a.peso / Math.sqrt(a.horas)).map((p): PasoConEstado => ({ id: p.id, nombre: p.nombre, horas: p.horas, guia: p.guia, base: p.base, pedida: p.pedida, practica: p.practica, ofertas: p.ofertas, estado: estados.get(p.id) ?? null }));
    const enCurso = orden.filter((p) => p.estado === "APRENDIENDO"), listas = orden.filter((p) => p.estado === "LISTO"), resto = orden.filter((p) => p.estado !== "APRENDIENDO" && p.estado !== "LISTO").slice(0, 12);
    return (
        <div className="space-y-10">
            <Encabezado titulo="Qué aprender">Sale de las ofertas que guardaste: primero lo que más piden y menos tiempo toma. Las horas son una estimación para ordenar, no una promesa.</Encabezado>
            {orden.length === 0 ? <p className="border-t border-[var(--linea)] py-6 text-[var(--mut)]">{!cv ? <>Primero crea tu CV en <Link href="/admin/cv-editor" className={`${ENLACE} underline`}>Currículum</Link>.</> : <>Guarda algunas ofertas que te gusten y aquí aparece lo que tienen en común. <Link href="/admin/jobs/portales" className={`${ENLACE} underline`}>Buscar ofertas</Link></>}</p> : (
                <>
                    {enCurso.length > 0 && <section aria-labelledby="curso"><h3 id="curso" className={`${TITULO} mb-2`}>En curso</h3><Aprender pasos={enCurso} /></section>}
                    {resto.length > 0 && <section aria-labelledby="sigue"><h3 id="sigue" className={`${TITULO} mb-2`}>Lo que más conviene</h3><Aprender pasos={resto} /></section>}
                    {listas.length > 0 && <section aria-labelledby="listas"><h3 id="listas" className={`${TITULO} mb-2`}>Ya lo sabes, falta mostrarlo en el CV</h3><Aprender pasos={listas} /></section>}
                </>
            )}
        </div>
    );
}
