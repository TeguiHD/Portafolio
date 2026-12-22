"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAuditLog } from "@/lib/audit";
import { JobApplicationStatus } from "@/generated/prisma/enums";
import { conPermiso } from "../permiso";

type ActionResult = { success: true } | { error: string };

export async function moveApplicationStatusAction(
    applicationId: string,
    targetStatus: JobApplicationStatus,
    note?: string,
    closureReason?: string
): Promise<ActionResult> {
    const permiso = await conPermiso("jobs.applications.manage");
    if ("error" in permiso) return permiso;
    const { userId } = permiso;

    if (!Object.hasOwn(JobApplicationStatus, targetStatus)) return { error: "Esa fase no existe" };

    const existing = await prisma.jobApplication.findFirst({
        where: { id: applicationId, userId },
        select: { id: true, status: true, appliedAt: true },
    });
    if (!existing) return { error: "Postulación no encontrada" };

    if (existing.status === targetStatus) {
        return { error: "La postulación ya tiene ese estado" };
    }

    // Se puede ir a cualquier fase: los procesos se saltan pasos y también hay que poder deshacer un clic. Todo queda en el historial.
    if (targetStatus === "CLOSED" && closureReason && closureReason.length > 500) {
        return { error: "Motivo de cierre demasiado largo" };
    }

    try {
        await prisma.$transaction(async (tx) => {
            await tx.jobApplication.update({
                where: { id: applicationId },
                data: {
                    status: targetStatus,
                    lastStatusAt: new Date(),
                    // La fecha de postulación es la primera vez que pasa de «enviada» en adelante.
                    ...(existing.appliedAt || ["PENDING", "CV_ADAPTED", "CLOSED"].includes(targetStatus) ? {} : { appliedAt: new Date() }),
                    // El paso agendado era de la fase anterior.
                    nextStep: null,
                    nextStepAt: null,
                    closureReason: targetStatus === "CLOSED" ? closureReason || null : null,
                },
            });

            await tx.jobApplicationEvent.create({
                data: {
                    userId,
                    applicationId,
                    fromStatus: existing.status,
                    toStatus: targetStatus,
                    note: note?.slice(0, 500) || null,
                    metadata: targetStatus === "CLOSED" && closureReason
                        ? { closureReason: closureReason.slice(0, 500) }
                        : undefined,
                },
            });
        });

        await createAuditLog({
            action: "jobs.application.status_changed",
            category: "users",
            userId,
            targetId: applicationId,
            targetType: "jobApplication",
            metadata: {
                fromStatus: existing.status,
                toStatus: targetStatus,
                closureReason: closureReason || null,
            },
        });

        revalidatePath("/admin/jobs", "layout");
        return { success: true };
    } catch (error) {
        console.error("[pipeline.moveStatus]", error);
        return { error: "No se pudo actualizar el estado" };
    }
}

export async function addApplicationNoteAction(
    applicationId: string,
    note: string
): Promise<ActionResult> {
    const permiso = await conPermiso("jobs.applications.manage");
    if ("error" in permiso) return permiso;
    const { userId } = permiso;

    const trimmed = note.trim().slice(0, 500);
    if (!trimmed) return { error: "La nota no puede estar vacía" };

    const existing = await prisma.jobApplication.findFirst({
        where: { id: applicationId, userId },
        select: { id: true, status: true },
    });
    if (!existing) return { error: "Postulación no encontrada" };

    try {
        await prisma.jobApplicationEvent.create({
            data: {
                userId,
                applicationId,
                fromStatus: existing.status,
                toStatus: existing.status,
                note: trimmed,
            },
        });

        revalidatePath("/admin/jobs", "layout");
        return { success: true };
    } catch (error) {
        console.error("[pipeline.addNote]", error);
        return { error: "No se pudo agregar la nota" };
    }
}

export async function deleteApplicationAction(applicationId: string): Promise<ActionResult> {
    const permiso = await conPermiso("jobs.applications.manage");
    if ("error" in permiso) return permiso;
    const { userId } = permiso;

    const existing = await prisma.jobApplication.findFirst({
        where: { id: applicationId, userId },
        select: { id: true },
    });
    if (!existing) return { error: "Postulación no encontrada" };

    try {
        await prisma.jobApplication.delete({ where: { id: applicationId } });

        await createAuditLog({
            action: "jobs.application.deleted",
            category: "users",
            userId,
            targetId: applicationId,
            targetType: "jobApplication",
        });

        revalidatePath("/admin/jobs", "layout");
        return { success: true };
    } catch (error) {
        console.error("[pipeline.delete]", error);
        return { error: "No se pudo eliminar la postulación" };
    }
}

const pasoSchema = z.object({
    paso: z.string().trim().max(160),
    cuando: z.string().datetime({ offset: true }).nullable(),
    ofertaLiquida: z.number().int().min(100_000).max(100_000_000).nullable(),
});

/** Qué viene y cuándo, más el monto si ya hubo una oferta. */
export async function guardarPasoAction(applicationId: string, entrada: z.infer<typeof pasoSchema>): Promise<ActionResult> {
    const permiso = await conPermiso("jobs.applications.manage");
    if ("error" in permiso) return permiso;
    const e = pasoSchema.safeParse(entrada);
    if (!e.success) return { error: "Revisa la fecha y el monto (en pesos al mes)" };
    const r = await prisma.jobApplication.updateMany({
        where: { id: applicationId, userId: permiso.userId },
        data: { nextStep: e.data.paso || null, nextStepAt: e.data.cuando ? new Date(e.data.cuando) : null, offerNet: e.data.ofertaLiquida },
    });
    if (!r.count) return { error: "Postulación no encontrada" };
    revalidatePath("/admin/jobs", "layout");
    return { success: true };
}
