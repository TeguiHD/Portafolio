import { globSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { ACCIONES, deIp, nombreAccion, nombreObjeto } from "../../src/modules/admin/auditoria/nombres";

test("cada acción que el código anota en la auditoría tiene su nombre en castellano", () => {
    // En los archivos que anotan, todo código «cosa.accion» que no sea un permiso es una acción.
    const permisos = readFileSync("src/lib/permissions.ts", "utf8"), sin = new Set<string>(), vistas = new Set<string>();
    for (const f of globSync("src/{app,lib,modules,services}/**/*.{ts,tsx}")) {
        const t = readFileSync(f, "utf8"); if (!/createAuditLog\(/.test(t) || f.endsWith("user-lifecycle.ts")) continue;
        for (const [, a] of t.matchAll(/["'`]([a-z_]+(?:\.[a-z_]+)+)["'`]/g)) if (!permisos.includes(`"${a}"`) && !permisos.includes(`'${a}'`)) { vistas.add(a!); if (!(a! in ACCIONES)) sin.add(a!); }
    }
    expect(vistas.size).toBeGreaterThan(30);
    expect([...sin]).toEqual([]);
});
test("un código sin nombre se muestra legible, y la IP cifrada se dice", () => {
    expect(nombreAccion("algo.nuevo_aqui")).toBe("algo › nuevo aqui"); expect(nombreObjeto("Transaction")).toBe("Movimiento"); expect(nombreObjeto("otro")).toBe("otro");
    expect(deIp("127.0.0.1")).toEqual({ rotulo: "IP", valor: "127.0.0.1" }); expect(deIp("0b38211d4c1df007")).toEqual({ rotulo: "IP cifrada", valor: "0b38211d…" }); expect(deIp("2001:db8::1").rotulo).toBe("IP");
});
