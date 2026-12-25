import type { Metadata } from "next";
import { requirePagePermission } from "@/lib/page-security";
import { prisma } from "@/lib/prisma";
import { Apuntes } from "@/modules/admin/apuntes/Apuntes";
import { listar } from "@/modules/admin/apuntes/datos.server";

export const metadata: Metadata = { title: "Apuntes | Panel" };

export default async function ApuntesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const s = await requirePagePermission("notes.own"), p = await searchParams, uno = (k: string) => (Array.isArray(p[k]) ? p[k][0] : p[k]) ?? "";
    const [iniciales, clientes] = await Promise.all([listar(s.user.id), prisma.quotationClient.findMany({ where: { userId: s.user.id }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 500 })]);
    // Lo que llega desde «Compartir» del teléfono: título, texto y enlace, sin repetir (muchas apps mandan el enlace dentro del texto).
    const [titulo, texto, enlace] = ["titulo", "texto", "enlace"].map((k) => uno(k).slice(0, 20_000).trim()) as [string, string, string];
    const traido = [texto.includes(titulo) ? "" : titulo, texto, enlace && !texto.includes(enlace) ? enlace : ""].filter(Boolean).join("\n");
    return <Apuntes iniciales={iniciales} clientes={clientes} traido={traido} />;
}
