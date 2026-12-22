import { requirePagePermission } from "@/lib/page-security";
import { prisma } from "@/lib/prisma";
import PipelineClient from "./client";
import type { ApplicationItem } from "../types";

export const dynamic = "force-dynamic";

export default async function JobsPipelinePage() {
    const session = await requirePagePermission("jobs.applications.view");

    const userId = session.user.id;

    const applicationsRaw = await prisma.jobApplication.findMany({
        where: { userId },
        include: {
            vacancy: {
                select: {
                    id: true, title: true, company: true, sourceUrl: true, source: true, applicantsCount: true,
                    applicantCounts: { select: { count: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 30 },
                },
            },
            analysis: {
                select: { id: true, matchScore: true, missingSkills: true },
            },
            adaptation: {
                select: { id: true, mode: true },
            },
            cvVersion: {
                select: { id: true, name: true },
            },
            events: {
                orderBy: { createdAt: "desc" },
                take: 20,
                select: {
                    id: true,
                    fromStatus: true,
                    toStatus: true,
                    note: true,
                    createdAt: true,
                },
            },
        },
        orderBy: { lastStatusAt: "desc" },
        take: 200,
    });

    const applications: ApplicationItem[] = applicationsRaw.map((app) => ({
        id: app.id,
        status: app.status,
        company: app.company,
        roleTitle: app.roleTitle,
        notes: app.notes,
        sourceUrl: app.sourceUrl,
        lastStatusAt: app.lastStatusAt.toISOString(),
        appliedAt: app.appliedAt?.toISOString() || null,
        nextStep: app.nextStep,
        nextStepAt: app.nextStepAt?.toISOString() ?? null,
        offerNet: app.offerNet,
        vacancy: {
            id: app.vacancy.id,
            title: app.vacancy.title,
            company: app.vacancy.company,
            sourceUrl: app.vacancy.sourceUrl,
            source: app.vacancy.source,
            applicantsCount: app.vacancy.applicantsCount,
            applicants: app.vacancy.applicantCounts.map((c) => ({ count: c.count, at: c.createdAt.toISOString() })).reverse(),
        },
        analysis: app.analysis
            ? {
                  id: app.analysis.id,
                  matchScore: app.analysis.matchScore,
                  missingSkills: app.analysis.missingSkills,
              }
            : null,
        adaptation: app.adaptation
            ? { id: app.adaptation.id, mode: app.adaptation.mode }
            : null,
        cvVersion: app.cvVersion
            ? { id: app.cvVersion.id, name: app.cvVersion.name }
            : null,
        events: app.events.map((e) => ({
            id: e.id,
            fromStatus: e.fromStatus,
            toStatus: e.toStatus,
            note: e.note,
            createdAt: e.createdAt.toISOString(),
        })),
    }));

    return <PipelineClient initialApplications={applications} />;
}
