import type { Metadata } from "next";
import { requirePagePermission } from "@/lib/page-security";
import { prisma } from "@/lib/prisma";
import { Apuntes } from "@/modules/admin/apuntes/Apuntes";
import { hasPermission } from "@/lib/permission-check";
import { validateVacancyUrl } from "@/services/job-scraper";
import { listar } from "@/modules/admin/apuntes/datos.server";

export const metadata: Metadata = { title: "Apuntes | Panel" };

export default async function ApuntesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const s = await requirePagePermission("notes.own"), p = await searchParams, uno = (k: string) => (Array.isArray(p[k]) ? p[k][0] : p[k]) ?? "";
    const [iniciales, clientes] = await Promise.all([listar(s.user.id), prisma.quotationClient.findMany({ where: { userId: s.user.id }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 500 })]);
    // Lo que llega desde «Compartir» del teléfono: título, texto y enlace, sin repetir (muchas apps mandan el enlace dentro del texto).
    const [titulo, texto, enlace] = ["titulo", "texto", "enlace"].map((k) => uno(k).slice(0, 20_000).trim()) as [string, string, string];
    const traido = [texto.includes(titulo) ? "" : titulo, texto, enlace && !texto.includes(enlace) ? enlace : ""].filter(Boolean).join("\n");
    // Si lo compartido trae el enlace de un portal de empleo, se ofrece importarlo como oferta en vez de guardarlo como apunte.
    const oferta = (traido.match(/https:\/\/[^\s<>"]{8,1500}/g) ?? []).find((u) => validateVacancyUrl(u).valid) ?? null;
    return <Apuntes iniciales={iniciales} clientes={clientes} traido={traido} oferta={oferta && (await hasPermission(s.user.id, s.user.role, "jobs.vacancies.manage")) ? oferta : null} />;
}
