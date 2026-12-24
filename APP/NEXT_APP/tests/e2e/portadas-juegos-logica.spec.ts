import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { VERSION_PORTADAS, portada, portadas } from "../../src/lib/portadas-juegos";

test("la versión de las portadas corresponde a los archivos: si cambia una imagen, cambia su dirección", () => {
    const dir = join(process.cwd(), "public/juegos"), h = createHash("sha256");
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".avif")).sort()) { h.update(f); h.update(readFileSync(join(dir, f))); }
    expect(VERSION_PORTADAS).toBe(h.digest("hex").slice(0, 8));
});

test("todas las portadas se piden con versión", () => {
    expect(portada("gato")).toBe(`/juegos/gato.avif?v=${VERSION_PORTADAS}`);
    expect(portadas("gato", false)).toBe(`/juegos/gato-640.avif?v=${VERSION_PORTADAS} 640w, /juegos/gato-960.avif?v=${VERSION_PORTADAS} 960w`);
    const sueltas: string[] = [], ver = (d: string): void => { for (const e of readdirSync(d, { withFileTypes: true })) { const r = join(d, e.name); if (e.isDirectory()) ver(r); else if (/\.tsx?$/.test(e.name) && e.name !== "portadas-juegos.ts" && /\/juegos\/\$\{[^}]+\}(-\d+)?\.avif/.test(readFileSync(r, "utf8"))) sueltas.push(r); } };
    ver(join(process.cwd(), "src"));
    expect(sueltas).toEqual([]);
});
