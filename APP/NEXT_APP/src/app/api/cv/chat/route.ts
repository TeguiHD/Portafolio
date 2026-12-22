import { NextRequest } from "next/server";
import { z } from "zod";
import { secureApiEndpoint, secureErrorResponse, secureJsonResponse } from "@/lib/api-security";
import { generateCvSuggestion, sanitizeAIOutput } from "@/services/cv-ai";

const cuerpo = z.object({
    message: z.string().trim().min(1).max(2000),
    conversationHistory: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) })).max(60).default([]),
    context: z.object({
        hasExperience: z.boolean(), hasSkills: z.boolean(), hasProjects: z.boolean(),
        skillCategories: z.array(z.string().max(80)).max(40), activeSection: z.enum(["experience", "projects"]).optional(),
    }).optional(),
});

export async function POST(request: NextRequest) {
    const security = await secureApiEndpoint(request, {
        requireAuth: true,
        requiredPermission: "cv.own.view",
        rateLimit: { limit: 20, windowMs: 60_000 },
        maxBodySize: 120 * 1024,
        allowedContentTypes: ["application/json"],
        auditAccess: true,
        checkAnomalies: true,
    });
    if (security.error) return security.error;
    const e = cuerpo.safeParse(security.body);
    if (!e.success) return secureJsonResponse({ success: false, action: "error", message: "El mensaje está vacío o es muy largo (máximo 2.000 caracteres).", error: "cuerpo" }, 400);
    try {
        const { message, conversationHistory, context } = e.data;
        return secureJsonResponse(sanitizeAIOutput(await generateCvSuggestion({ userMessage: message, conversationHistory, currentContext: context })));
    } catch (error) {
        return secureErrorResponse("Error al procesar el mensaje", 500, error instanceof Error ? error : new Error(String(error)));
    }
}
