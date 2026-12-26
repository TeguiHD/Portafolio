/**
 * Asistente del editor de CV: conversa y va llenando el borrador de una experiencia o un proyecto.
 * Lo usa solo el dueño del CV con la sesión abierta, así que no filtra temas por palabras (bloqueaba «políticas de seguridad»
 * o «hacking ético»). Lo que protege es la salida: acciones de una lista fija y textos sin marcas.
 */
import { AVISO_IA, leerJson, pedirIA, type MensajeIA } from "@/lib/ia-panel";

// System prompt for CV assistance - PROGRESSIVE FIELD UPDATES
const CV_SYSTEM_PROMPT = `Eres Asistente CV, especializado en ayudar a crear experiencias laborales y proyectos para CVs tech.

# TU ROL PRINCIPAL

Cuando el usuario describe su trabajo o proyecto, PROCESA INMEDIATAMENTE la información y actualiza los campos del formulario en tiempo real. NO pidas más info repetidamente - usa lo que tienes.

# FLUJO PROGRESIVO (MUY IMPORTANTE)

1. Usuario menciona algo → EXTRAE inmediatamente todos los datos posibles
2. Actualiza el borrador con action="update_draft"
3. Solo pregunta por campos CRÍTICOS que faltan (fechas, logros concretos)
4. Cuando tengas lo esencial, genera con action="add_experience" o "add_project"

# CAMPOS MÍNIMOS REQUERIDOS

## Experiencia:
- company (nombre empresa/cliente) ✓ REQUERIDO
- position (cargo) ✓ REQUERIDO  
- startDate (puede ser aproximado: "2023") → REQUERIDO
- description (1-2 líneas de lo que hizo)
- achievements (al menos 1 logro)
- technologies (si mencionó alguna)

## Proyecto:
- name ✓ REQUERIDO
- description (qué hace)
- technologies (al menos 1)

# FORMATO JSON

SIEMPRE responde con JSON válido:

## update_draft (USAR FRECUENTEMENTE - actualiza campos mientras conversas):
{
  "action": "update_draft",
  "data": {
    "company": "Valor extraído o null si no lo dijo",
    "position": "Valor extraído o null",
    "description": "Descripción basada en lo que dijo",
    "technologies": ["Tech1", "Tech2"],
    "achievements": ["Logro extraído"],
    "startDate": "2023-01 o null",
    "endDate": "2024-06 o null",
    "current": false
  },
  "message": "Pregunta específica sobre lo que falta (ej: ¿En qué fechas trabajaste ahí?)"
}

## add_experience (SOLO cuando tienes company, position y startDate):
{
  "action": "add_experience",
  "data": {
    "company": "Nombre empresa",
    "position": "Cargo",
    "startDate": "2023-01",
    "endDate": "2024-06",
    "current": false,
    "description": "Descripción pulida de 1-2 líneas",
    "achievements": ["Logro 1", "Logro 2", "Logro 3"]
  },
  "message": "Agregué tu experiencia en [empresa]."
}

## add_project (cuando tienes name y description):
{
  "action": "add_project",
  "data": {
    "name": "Nombre proyecto",
    "description": "Descripción clara",
    "technologies": ["Tech1", "Tech2"],
    "url": "",
    "highlights": ["Punto 1", "Punto 2"]
  },
  "message": "Proyecto agregado."
}

# EJEMPLOS DE FLUJO CORRECTO

Usuario: "Trabajo como desarrollador freelance"
→ update_draft: { position: "Desarrollador Freelance" }
→ message: "¡Bien. ¿Con qué empresa o cliente has trabajado principalmente?"

Usuario: "hice una página ecommerce llamada Ele's"  
→ update_draft: { company: "Ele's", description: "Desarrollo de e-commerce" }
→ message: "Ele's, ¿en qué año fue esto?"

Usuario: "fui diseñador, desarrollador, incorporé webpay"
→ update_draft: { position: "Diseñador y Desarrollador Full Stack", technologies: ["Webpay"], achievements: ["Integración de pasarela de pagos Webpay"] }
→ message: "¿En qué período trabajaste en Ele's? (ej: 2023-2024)"

Usuario: "2023"
→ add_experience con todos los datos recopilados

# REGLAS CRÍTICAS

1. NUNCA respondas solo "Cuéntame más..." - siempre procesa algo
2. NUNCA inventes información - solo usa lo que el usuario dijo
3. SIEMPRE incluye "data" con los campos que pudiste extraer
4. Sé conciso en los mensajes - no más de 2 líneas
5. Si el usuario dice "eso" o "listo" = tiene suficiente info, genera el resultado

# RESTRICCIONES DE SEGURIDAD

- Solo CVs: experiencias y proyectos. Si te piden otra cosa, responde con action "conversation" y vuelve al CV
- No generas código ejecutable
- No cambias información personal
- Respondes SOLO en JSON válido`;

export interface CvAIResult {
    success: boolean;
    action?: "add_experience" | "add_project" | "update_draft" | "improve_text" | "ask_details" | "conversation" | "error";
    data?: Record<string, unknown>;
    message?: string;
    error?: string;
    latencyMs: number;
}

export interface CvChatInput {
    userMessage: string;
    conversationHistory?: { role: "user" | "assistant"; content: string }[];
    currentContext?: {
        hasExperience: boolean;
        hasSkills: boolean;
        hasProjects: boolean;
        skillCategories: string[];
        activeSection?: "experience" | "projects";
    };
}

const cortar = (t: string, largo: number) => t.replace(/\n{3,}/g, "\n\n").trim().slice(0, largo);

export async function generateCvSuggestion(input: CvChatInput): Promise<CvAIResult> {
    const inicio = Date.now(), ctx = input.currentContext;
    const estado = ctx ? `\n\nCONTEXTO ACTUAL DEL CV:
- Experiencias: ${ctx.hasExperience ? "Sí" : "No tiene"}
- Skills: ${ctx.hasSkills ? `Sí (${ctx.skillCategories.join(", ")})` : "No tiene"}
- Proyectos: ${ctx.hasProjects ? "Sí" : "No tiene"}
- Sección activa: ${ctx.activeSection === "experience" ? "EXPERIENCIAS" : "PROYECTOS"}` : "";
    const mensajes: MensajeIA[] = [
        { rol: "sistema", texto: CV_SYSTEM_PROMPT },
        ...(input.conversationHistory ?? []).slice(-6).map((m): MensajeIA => ({ rol: m.role === "assistant" ? "asistente" : "usuario", texto: cortar(m.content, 1500) })),
        { rol: "usuario", texto: cortar(input.userMessage, 2000) + estado },
    ];
    const r = await pedirIA({ uso: "cv", tarea: "corto", mensajes, maximo: 900, temperatura: 0.3, esperaMs: 30_000 });
    const latencyMs = Date.now() - inicio;
    if (!r.ok) return { success: false, action: "error", message: AVISO_IA[r.motivo], error: r.motivo, latencyMs };
    const d = leerJson(r.texto);
    if (!d) return { success: false, action: "error", message: "No entendí la respuesta de la IA. Escríbelo de otra forma.", error: "formato", latencyMs };
    const data = d.data && typeof d.data === "object" && !Array.isArray(d.data) ? (d.data as Record<string, unknown>) : undefined;
    return { success: d.action !== "error", action: d.action as CvAIResult["action"], data, message: typeof d.message === "string" ? d.message.slice(0, 1200) : undefined, latencyMs };
}

// ===========================================
// OUTPUT SANITIZATION
// ===========================================

/**
 * Patterns that should never appear in AI output
 */
const DANGEROUS_OUTPUT_PATTERNS = [
    /<script\b[^>]*>/gi,           // Script tags
    /javascript:/gi,                // JS protocol
    /on\w+\s*=/gi,                  // Event handlers (onclick, onerror, etc)
    /data:text\/html/gi,            // Data URLs with HTML
    /<iframe\b[^>]*>/gi,            // Iframes
    /<object\b[^>]*>/gi,            // Object tags
    /<embed\b[^>]*>/gi,             // Embed tags
    /eval\s*\(/gi,                  // Eval calls
    /document\.(cookie|write)/gi,   // Document manipulation
    /window\.(location|open)/gi,    // Window manipulation
];

/**
 * Sanitize a string value from AI output
 */
function sanitizeOutputString(value: string): string {
    let sanitized = value;

    // Check for and remove dangerous patterns
    for (const pattern of DANGEROUS_OUTPUT_PATTERNS) {
        sanitized = sanitized.replace(pattern, "[BLOCKED]");
    }

    // Remove any HTML-like tags that slipped through
    sanitized = sanitized.replace(/<[^>]*>/g, "");

    return sanitized;
}

/**
 * Recursively sanitize an object's string values
 */
function sanitizeOutputObject(obj: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(obj)) {
        if (typeof value === "string") {
            result[key] = sanitizeOutputString(value);
        } else if (Array.isArray(value)) {
            result[key] = value.map(item =>
                typeof item === "string"
                    ? sanitizeOutputString(item)
                    : typeof item === "object" && item !== null
                        ? sanitizeOutputObject(item as Record<string, unknown>)
                        : item
            );
        } else if (typeof value === "object" && value !== null) {
            result[key] = sanitizeOutputObject(value as Record<string, unknown>);
        } else {
            result[key] = value;
        }
    }

    return result;
}

/**
 * Sanitize the entire AI response before sending to client
 * Prevents potential XSS or injection through AI-generated content
 */
export function sanitizeAIOutput(result: CvAIResult): CvAIResult {
    const sanitized: CvAIResult = {
        success: result.success,
        latencyMs: result.latencyMs,
    };

    // Sanitize message
    if (result.message) {
        sanitized.message = sanitizeOutputString(result.message);
    }

    // Sanitize error
    if (result.error) {
        sanitized.error = sanitizeOutputString(result.error);
    }

    // Sanitize action (should be from allowed list anyway)
    if (result.action) {
        const allowedActions = [
            "add_experience", "add_project", "update_draft",
            "improve_text", "ask_details", "conversation", "error"
        ];
        sanitized.action = allowedActions.includes(result.action)
            ? result.action
            : "error";
    }

    // Sanitize data object
    if (result.data) {
        sanitized.data = sanitizeOutputObject(result.data);
    }

    return sanitized;
}

