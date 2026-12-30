import { expect, test } from "@playwright/test";
import { NextRequest } from "next/server.js";
import { cargarServidor, redisFalso } from "./servidor-de-prueba";

/** La IA del regex responde siempre, y deja anotado el uso solo de quien no pidió lo contrario. */
async function montar() {
    const filas: { action: string; metadata: Record<string, unknown> }[] = [], hecho = { success: true, latencyMs: 5 };
    const { POST } = await cargarServidor<{ POST(q: NextRequest): Promise<Response> }>("src/app/api/tools/regex-ai/route.ts", {
        "@/lib/prisma": { prisma: { tool: { findUnique: async () => ({ id: "t1" }) }, toolUsage: { create: async ({ data }: { data: (typeof filas)[number] }) => { filas.push(data); } } } },
        "@/lib/redis": redisFalso().modulo,
        "@/services/regex-ia": { generateRegexWithAI: async () => ({ ...hecho, regex: "a", flags: "g" }), generateExamplesForRegex: async () => ({ ...hecho, examples: ["a"] }), generateCodeForRegex: async () => ({ ...hecho, code: "x" }), LENGUAJES: ["javascript"], MODOS: { match: "" } },
    });
    const pedir = (cuerpo: object, cabeceras: Record<string, string> = {}) => POST(new NextRequest("http://sitio/api/tools/regex-ai", { method: "POST", headers: { "content-type": "application/json", "x-real-ip": "203.0.113.77", ...cabeceras }, body: JSON.stringify(cuerpo) }));
    return { filas, pedir };
}
const TODO = [{ prompt: "correos chilenos" }, { action: "examples", regex: "a+", flags: "g" }, { action: "generate_code", regex: "a+", flags: "g", language: "javascript", mode: "match" }];

test("cada uso queda anotado sin lo que se escribió", async () => {
    const { filas, pedir } = await montar();
    for (const c of TODO) expect((await pedir(c)).status).toBe(200);
    expect(filas.map((f) => f.action)).toEqual(["ai_generate", "ai_examples", "ai_code"]); expect(JSON.stringify(filas)).not.toMatch(/correos chilenos|a\+|203\.0\.113/);
});
for (const [como, extra, cabeceras] of [["«No rastrear»", {}, { dnt: "1" }], ["Global Privacy Control", {}, { "sec-gpc": "1" }], ["«No contar mis visitas»", { sinContar: true }, {}]] as const) {
    test(`con ${como} la IA responde igual y no queda ninguna fila`, async () => {
        const { filas, pedir } = await montar();
        for (const c of TODO) expect((await pedir({ ...c, ...extra }, cabeceras)).status).toBe(200);
        expect(filas).toEqual([]);
    });
}
