import { NextRequest, NextResponse } from "next/server";
import { ipCliente } from "@/lib/ip-cliente";
import { ipParaUso } from "@/lib/ip-uso";
import { generateRegexWithAI, generateExamplesForRegex, generateCodeForRegex, LENGUAJES, MODOS } from "@/services/regex-ia";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/redis";
import { cabeceraReserva } from "@/modules/medidas/reglas";

const RATE_LIMIT = 5, RATE_WINDOW_SECONDS = 5 * 60;
const MAX_REGEX_LENGTH = 500;
const VALID_REGEX_FLAGS = /^[gimsuydv]*$/;

export async function POST(request: NextRequest) {
    const ip = ipCliente(request.headers);
    // Solo por origen: mezclarlo con el navegador dejaba empezar de cero con cambiar una cabecera.
    const rateCheck = await checkRateLimit(`regex-ia:${ipParaUso(ip)}`, RATE_LIMIT, RATE_WINDOW_SECONDS);
    const responseHeaders: Record<string, string> = {
        "X-RateLimit-Limit": String(RATE_LIMIT),
        "X-RateLimit-Remaining": String(rateCheck.remaining),
        "X-RateLimit-Reset": String(rateCheck.resetIn),
    };

    if (!rateCheck.allowed) {
        return NextResponse.json(
            {
                error: "Límite de solicitudes excedido",
                message: `Espera ${rateCheck.resetIn} segundos`,
                retryAfter: rateCheck.resetIn
            },
            { status: 429, headers: responseHeaders }
        );
    }

    try {
        const body = await request.json();
        const { prompt, action, regex, flags } = body;
        // Quien pide no ser rastreado, o apretó «No contar mis visitas», usa la IA sin dejar fila.
        const contar = !cabeceraReserva(request.headers) && body.sinContar !== true;

        // Handle EXAMPLES generation (separate action)
        if (action === "examples") {
            if (!regex || typeof regex !== "string") {
                return NextResponse.json(
                    { error: "Se requiere un patrón regex válido" },
                    { status: 400, headers: responseHeaders }
                );
            }

            if (regex.length > MAX_REGEX_LENGTH) {
                return NextResponse.json(
                    { error: `Patrón regex demasiado largo (máx ${MAX_REGEX_LENGTH} caracteres)` },
                    { status: 400, headers: responseHeaders }
                );
            }

            if (flags && (typeof flags !== "string" || !VALID_REGEX_FLAGS.test(flags))) {
                return NextResponse.json(
                    { error: "Flags regex inválidos" },
                    { status: 400, headers: responseHeaders }
                );
            }

            const examplesResult = await generateExamplesForRegex(regex, flags || "g");

            // Log examples generation
            try {
                const tool = await prisma.tool.findUnique({ where: { slug: "regex" } });
                if (tool && contar) {
                    await prisma.toolUsage.create({
                        data: {
                            toolId: tool.id,
                            action: "ai_examples",
                            ip: ipParaUso(ip),
                            metadata: {
                                largo: regex.length,
                                examplesCount: examplesResult.examples?.length || 0,
                                success: examplesResult.success,
                                latencyMs: examplesResult.latencyMs,
                            }
                        }
                    });
                }
            } catch (prismaError) {
                console.error("Failed to log examples usage:", prismaError);
            }

            if (!examplesResult.success) {
                return NextResponse.json(
                    { error: examplesResult.error, latencyMs: examplesResult.latencyMs },
                    { status: 422, headers: responseHeaders }
                );
            }

            return NextResponse.json({
                examples: examplesResult.examples,
                latencyMs: examplesResult.latencyMs
            }, { headers: responseHeaders });
        }

        // Handle CODE generation (separate action)
        if (action === "generate_code") {
            const { language, mode, replacement } = body;

            if (!regex || typeof regex !== "string") {
                return NextResponse.json(
                    { error: "Se requiere un patrón regex válido" },
                    { status: 400, headers: responseHeaders }
                );
            }

            if (regex.length > MAX_REGEX_LENGTH) {
                return NextResponse.json(
                    { error: `Patrón regex demasiado largo (máx ${MAX_REGEX_LENGTH} caracteres)` },
                    { status: 400, headers: responseHeaders }
                );
            }

            if (flags && (typeof flags !== "string" || !VALID_REGEX_FLAGS.test(flags))) {
                return NextResponse.json(
                    { error: "Flags regex inválidos" },
                    { status: 400, headers: responseHeaders }
                );
            }

            if (!language || typeof language !== "string") {
                return NextResponse.json(
                    { error: "Se requiere un lenguaje de programación" },
                    { status: 400, headers: responseHeaders }
                );
            }

            const codeResult = await generateCodeForRegex(
                regex,
                flags || "g",
                language,
                mode || "match",
                replacement
            );

            // Log code generation
            try {
                const tool = await prisma.tool.findUnique({ where: { slug: "regex" } });
                if (tool && contar) {
                    await prisma.toolUsage.create({
                        data: {
                            toolId: tool.id,
                            action: "ai_code",
                            ip: ipParaUso(ip),
                            metadata: {
                                largo: regex.length,
                                // Solo valores de la lista: lo que escriba el visitante no se guarda.
                                language: LENGUAJES.includes(language) ? language : "otro",
                                mode: typeof mode === "string" && Object.hasOwn(MODOS, mode) ? mode : "match",
                                success: codeResult.success,
                                latencyMs: codeResult.latencyMs,
                            }
                        }
                    });
                }
            } catch (prismaError) {
                console.error("Failed to log code generation usage:", prismaError);
            }

            if (!codeResult.success) {
                return NextResponse.json(
                    { error: codeResult.error, latencyMs: codeResult.latencyMs },
                    { status: 422, headers: responseHeaders }
                );
            }

            return NextResponse.json({
                code: codeResult.code,
                language: codeResult.language,
                latencyMs: codeResult.latencyMs
            }, { headers: responseHeaders });
        }

        // Default: Handle REGEX generation
        if (!prompt || typeof prompt !== "string") {
            return NextResponse.json(
                { error: "Se requiere un prompt válido" },
                { status: 400, headers: responseHeaders }
            );
        }

        if (prompt.length > 200) {
            return NextResponse.json(
                { error: "El prompt es demasiado largo (máx 200 caracteres)" },
                { status: 400, headers: responseHeaders }
            );
        }

        // Generate regex with AI
        const result = await generateRegexWithAI(prompt);

        // Log to ToolUsage for metrics
        try {
            const tool = await prisma.tool.findUnique({ where: { slug: "regex" } });
            if (tool && contar) {
                await prisma.toolUsage.create({
                    data: {
                        toolId: tool.id,
                        action: "ai_generate",
                        ip: ipParaUso(ip),
                        metadata: {
                            largo: prompt.length,
                            success: result.success,
                            latencyMs: result.latencyMs,
                            error: result.error || null,
                        }
                    }
                });
            }
        } catch (prismaError) {
            console.error("Failed to log AI usage:", prismaError);
            // Non-blocking: continue even if logging fails
        }

        if (!result.success) {
            return NextResponse.json(
                {
                    error: result.error,
                    suggestion: result.suggestion,
                    latencyMs: result.latencyMs
                },
                { status: 422, headers: responseHeaders }
            );
        }

        return NextResponse.json({
            regex: result.regex,
            flags: result.flags,
            explanation: result.explanation,
            examples: result.examples,
            latencyMs: result.latencyMs
        }, { headers: responseHeaders });

    } catch (error) {
        console.error("Regex AI endpoint error:", error);
        return NextResponse.json(
            { error: "Error interno del servidor" },
            { status: 500, headers: responseHeaders }
        );
    }
}
