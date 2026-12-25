import { expect, test } from "@playwright/test";

/** /.well-known/security.txt (RFC 9116): a quién avisarle de una falla. Vencido no sirve, así que la prueba reclama antes. */
test("el contacto de seguridad se lee, apunta aquí y no está por vencer", async ({ request }) => {
    const r = await request.get("/.well-known/security.txt");
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toContain("text/plain");
    const texto = await r.text();
    expect(texto).toMatch(/^Contact: mailto:contacto@devnico\.cl$/m);
    expect(texto).toMatch(/^Canonical: https:\/\/devnico\.cl\/\.well-known\/security\.txt$/m);
    const vence = Date.parse(texto.match(/^Expires: (.+)$/m)![1]!), dias = (vence - Date.now()) / 864e5;
    expect(dias).toBeGreaterThan(30);
    expect(dias).toBeLessThan(366);
});
