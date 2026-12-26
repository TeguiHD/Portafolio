import Link from "next/link";
import { CheckCircle, CircleAlert } from "lucide-react";
import { auth } from "@/lib/auth";
import { exigeDosPasos } from "@/lib/politica-acceso.server";
import { prisma } from "@/lib/prisma";
import { estadoServidor } from "@/services/servidor";
import { ExigirDosPasos } from "./ExigirDosPasos";
import { revisar, type Punto } from "./puntos";

/** Lo que protege la cuenta y los datos, punto por punto: lo que falta va primero y dice dónde se arregla. */
export async function Revision({ userId, dueno }: { userId: string; dueno: boolean }) {
    const tokenId = (await auth())?.user?.sessionTokenId ?? "";
    const [llaves, sesiones, sinDosPasos, u, servidor, exigidos] = await Promise.all([
        prisma.passkey.count({ where: { userId } }),
        prisma.userSession.findMany({ where: { userId, isActive: true, expiresAt: { gt: new Date() }, tokenId: { not: tokenId } }, select: { lastActivity: true } }),
        dueno ? prisma.user.count({ where: { isActive: true, mfaEnabled: false, role: { in: ["SUPERADMIN", "ADMIN", "MODERATOR"] } } }) : 0,
        prisma.user.findUnique({ where: { id: userId }, select: { mfaEnabled: true } }),
        dueno ? estadoServidor().catch(() => null) : null,
        exigeDosPasos(),
    ]);
    const puntos = revisar({ llaves, dosPasos: u?.mfaEnabled ?? false, otrasSesiones: sesiones.length, sinDosPasos, exigidos, respaldo: dueno ? servidor?.respaldo?.fecha ?? null : undefined, ahora: Date.now() }), faltan = puntos.filter((p) => !p.bien).length;
    return (
        <section aria-labelledby="revision-t">
            <h2 id="revision-t" className="text-[15px] font-semibold text-[var(--mut)]">Tu cuenta y tus datos</h2>
            <p className="mb-3 mt-1 text-[15px] text-[var(--txt)]">{faltan === 0 ? "Todo en orden." : faltan === 1 ? "Falta una cosa." : `Faltan ${faltan} cosas.`}</p>
            <ul className="border-t border-[var(--linea)]">{puntos.map((p) => <Fila key={p.id} p={p} />)}</ul>
            {dueno ? <ExigirDosPasos exige={exigidos} propia={u?.mfaEnabled ?? false} sinActivar={sinDosPasos} /> : null}
        </section>
    );
}

function Fila({ p }: { p: Punto }) {
    return (
        <li className="grid grid-cols-[20px_minmax(0,1fr)] items-start gap-x-3 gap-y-1 border-b border-[var(--linea)] py-3 sm:grid-cols-[20px_minmax(0,1fr)_auto]">
            {p.bien ? <CheckCircle size={18} className="mt-0.5 text-[var(--exito)]" aria-label="En orden" /> : <CircleAlert size={18} className="mt-0.5 text-[var(--aviso)]" aria-label="Falta" />}
            <p className="text-[15px] text-[var(--txt)]"><span className="font-semibold">{p.titulo}</span> <span className="text-[var(--mut)]">{p.detalle}</span></p>
            {p.href ? <Link href={p.href} className="inline-flex min-h-10 items-center rounded text-sm font-semibold text-[var(--txt)] underline decoration-[var(--linea-2)] underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--acento)] max-sm:col-start-2 sm:min-h-0">{p.accion}</Link> : null}
        </li>
    );
}
