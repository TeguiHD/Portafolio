import { expect, test } from "@playwright/test";
import { globSync, readFileSync } from "node:fs";
import { buildPulsePlaceholderImage } from "../../src/modules/pulse/lib/server-utils";

test("ninguna ruta dibuja con la marca del sitio un texto que venga en la dirección", () => {
    // Quien arma el enlace elige el texto, y sale servido desde el dominio como si fuera del sitio.
    const dibujan = globSync("src/app/**/route.{ts,tsx}").filter((f) => { const c = readFileSync(f, "utf8"); return /image\/svg\+xml|ImageResponse/.test(c) && /searchParams|nextUrl/.test(c); });
    expect(dibujan).toEqual([]);
});

test("la nota sin foto lleva una marca que no se pide: el índice la descarta y ninguna ruta la contesta", () => {
    const marca = buildPulsePlaceholderImage("Fuente", "ai", "Un titular").split("?")[0]!;
    expect(globSync(`src/app${marca}/**`)).toEqual([]);
    expect(readFileSync("src/modules/pulse/blog/Indice.tsx", "utf8")).toContain(`!n.imageUrl.startsWith("${marca}")`);
});
