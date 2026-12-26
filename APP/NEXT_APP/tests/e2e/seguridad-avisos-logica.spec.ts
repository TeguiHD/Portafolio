import { expect, test } from "@playwright/test";
import { correoDeAviso } from "../../src/lib/correo-de-aviso";

const AVISO = {
    severity: "critical", type: "TEMP_BLOCK_L3", title: "Bloqueo", description: "x", timestamp: new Date("2026-12-26T12:00:00Z"),
    details: { razon: "</pre><img src=x>" }, requestPath: "/<script>alert(1)</script>",
} as const;

test.describe("avisos de seguridad por correo", () => {
    test("sin destinatario configurado no hay correo: antes caía en un dominio ajeno", () => {
        for (const vacio of [undefined, "", "  "]) expect(correoDeAviso(AVISO, vacio)).toBeNull();
        expect(correoDeAviso(AVISO, " avisos@ejemplo.cl ")!.to).toBe("avisos@ejemplo.cl");
    });

    test("lo que escribió el visitante llega como texto, no como HTML", () => {
        const { subject, body } = correoDeAviso(AVISO, "avisos@ejemplo.cl")!;
        expect(subject).toBe("[CRITICAL] Bloqueo");
        expect(body).not.toMatch(/<script|<img/);
        expect(body).toContain("&lt;script&gt;alert(1)&lt;");
        expect(body).toContain("pre&gt;&lt;img src=x&gt;");
    });
});
