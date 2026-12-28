import { execFile } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const correr = (...rutas: string[]) => new Promise<{ codigo: number; salida: string }>((listo) => execFile(process.execPath, ["scripts/revisar-expresiones.mjs", ...rutas], { timeout: 100_000 }, (e, salida) => listo({ codigo: e ? Number(e.code ?? 99) : 0, salida })));

test("ninguna expresión del servidor se traba con un texto preparado", async () => {
    test.setTimeout(110_000);
    const { codigo, salida } = await correr();
    expect(salida).toContain("se pueden trabar"); expect(codigo, salida).toBe(0);
});
test("el revisor reconoce una que sí se traba", async () => {
    test.setTimeout(60_000);
    const ruta = join(await mkdtemp(join(tmpdir(), "expresiones-")), "mala.ts");
    await writeFile(ruta, "export const mala = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/, buena = /(?<!\\n)\\n{2,}•/g;");
    const { codigo, salida } = await correr(ruta);
    expect(codigo).toBe(1); expect(salida).toContain("1 se pueden trabar");
});
