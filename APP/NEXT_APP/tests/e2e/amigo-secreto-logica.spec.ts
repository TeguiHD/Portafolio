import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { sortear } from "../../src/lib/amigo-secreto/sorteo";
import { limpiarTexto, validarGrupo } from "../../src/lib/amigo-secreto/validar";
import { enlace, huella, idGrupoNuevo, leerFragmento, secretoDeParticipante, secretoNuevo } from "../../src/lib/amigo-secreto/secretos";
import { conEntrada, firmar, sinGrupo, sinParticipante, verificar } from "../../src/lib/amigo-secreto/sesion";
import { claveLimiteProxy, reglaLimite } from "../../src/lib/limite-proxy";

/** Amigo secreto: el sorteo y la validación del grupo, sin servidor. */
test.describe("amigo secreto: sorteo", () => {
    test("nadie se regala a sí mismo y es una permutación", () => {
        for (let k = 0; k < 500; k++) {
            const r = sortear(7, []) as number[];
            expect([...r].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6]);
            r.forEach((j, i) => expect(j).not.toBe(i));
        }
    });
    test("respeta las exclusiones en los dos sentidos", () => {
        for (let k = 0; k < 500; k++) {
            const r = sortear(5, [[0, 1], [2, 3]]) as number[];
            expect(r[0]).not.toBe(1); expect(r[1]).not.toBe(0); expect(r[2]).not.toBe(3); expect(r[3]).not.toBe(2);
        }
    });
    test("reparte parejo: los 9 desarreglos de 4 personas en 9.000 sorteos", () => {
        const cuenta = new Map<string, number>();
        for (let k = 0; k < 9000; k++) { const c = (sortear(4, []) as number[]).join(""); cuenta.set(c, (cuenta.get(c) ?? 0) + 1); }
        expect(cuenta.size).toBe(9);
        for (const n of cuenta.values()) { expect(n).toBeGreaterThan(850); expect(n).toBeLessThan(1150); }
    });
    test("dice quién queda sin destino, o -1 si es imposible sin un culpable", () => {
        expect(sortear(3, [[0, 1], [0, 2]])).toEqual({ sinDestino: 0 });
        expect(sortear(3, [[0, 1]])).toEqual({ sinDestino: -1 }); // 0 y 1 solo pueden regalarle a 2
        expect(sortear(40, [])).toHaveLength(40);
    });
    test("con casi todo excluido igual encuentra un sorteo (mezclar y descartar no alcanza)", () => {
        // Doce personas en ronda: cada una solo puede regalarle a una de sus dos vecinas. Hay 4 sorteos entre 12! mezclas.
        const n = 12;
        const excluidos: [number, number][] = [];
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (j - i !== 1 && j - i !== n - 1) excluidos.push([i, j]);
        for (let k = 0; k < 20; k++) {
            const r = sortear(n, excluidos) as number[];
            expect([...r].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
            r.forEach((j, i) => expect([(i + 1) % n, (i + n - 1) % n]).toContain(j));
        }
    });
});

test.describe("amigo secreto: validación", () => {
    const base = { nombre: " Oficina ", fecha: "2026-12-24", monto: 10000, nombres: ["Ana", "Benja", "Carla"], exclusiones: [] as [number, number][] };
    test("un grupo bien escrito pasa, con el nombre limpio", () => {
        expect(validarGrupo(base, "2026-12-09")).toEqual({ ok: true, grupo: { ...base, nombre: "Oficina" } });
        expect(validarGrupo({ ...base, monto: null, exclusiones: [[1, 0], [0, 1]] }, "2026-12-09")).toMatchObject({ ok: true, grupo: { monto: null, exclusiones: [[0, 1]] } });
    });
    test("límites, nombres repetidos y fechas fuera de rango", () => {
        expect(validarGrupo({ ...base, nombres: ["Ana", " ana ", "Carla"] }, "2026-12-09")).toMatchObject({ ok: false, campo: "nombres", error: expect.stringContaining("Ana") });
        expect(validarGrupo({ ...base, nombres: ["Ana", "Benja"] }, "2026-12-09")).toMatchObject({ ok: false, campo: "nombres" });
        expect(validarGrupo({ ...base, nombres: Array.from({ length: 41 }, (_, i) => `P${i}`) }, "2026-12-09")).toMatchObject({ ok: false, campo: "nombres" });
        expect(validarGrupo({ ...base, nombres: ["Ana", "", "Carla"] }, "2026-12-09")).toMatchObject({ ok: false, campo: "nombres" });
        expect(validarGrupo({ ...base, nombres: ["Ana", "B".repeat(41), "Carla"] }, "2026-12-09")).toMatchObject({ ok: false, campo: "nombres" });
        expect(validarGrupo({ ...base, nombre: "x".repeat(61) }, "2026-12-09")).toMatchObject({ ok: false, campo: "nombre" });
        expect(validarGrupo({ ...base, fecha: "2026-12-08" }, "2026-12-09")).toMatchObject({ ok: false, campo: "fecha" });
        expect(validarGrupo({ ...base, fecha: "2027-12-11" }, "2026-12-09")).toMatchObject({ ok: false, campo: "fecha" });
        expect(validarGrupo({ ...base, fecha: "2026-02-31" }, "2026-01-09")).toMatchObject({ ok: false, campo: "fecha" });
        expect(validarGrupo({ ...base, monto: 1.5 }, "2026-12-09")).toMatchObject({ ok: false, campo: "monto" });
        expect(validarGrupo({ ...base, monto: 10_000_001 }, "2026-12-09")).toMatchObject({ ok: false, campo: "monto" });
        expect(validarGrupo({ ...base, exclusiones: [[0, 0]] }, "2026-12-09")).toMatchObject({ ok: false, campo: "exclusiones" });
        expect(validarGrupo({ ...base, exclusiones: [[0, 3]] }, "2026-12-09")).toMatchObject({ ok: false, campo: "exclusiones" });
        expect(validarGrupo("hola", "2026-12-09")).toMatchObject({ ok: false });
        expect(validarGrupo(null, "2026-12-09")).toMatchObject({ ok: false });
    });
    test("el texto se guarda limpio: sin caracteres de control ni de dirección, y el HTML queda como texto", () => {
        const raro = "  <b>Ana</b>" + String.fromCodePoint(0x202e) + " \n  López ";
        expect(limpiarTexto(raro, 40)).toBe("<b>Ana</b> López");
        expect(limpiarTexto("libros\n\n\nmate" + String.fromCodePoint(7), 500, true)).toBe("libros\nmate");
        expect(limpiarTexto("a".repeat(50), 40)).toHaveLength(40);
        expect(limpiarTexto(Array.from({ length: 14 }, (_, i) => `linea ${i}`).join("\n"), 500, true).split("\n")).toHaveLength(10);
    });
});

test.describe("amigo secreto: tablas", () => {
    test("la migración crea las dos tablas, borra en cascada, registra la herramienta y no guarda correo, teléfono ni IP", () => {
        const sql = readFileSync("prisma/migrations/20261210120000_amigo_secreto/migration.sql", "utf8");
        expect(sql).toContain('CREATE TABLE "SecretSantaGroup"');
        expect(sql).toContain('CREATE TABLE "SecretSantaMember"');
        expect(sql).toMatch(/FOREIGN KEY \("groupId"\) REFERENCES "SecretSantaGroup"\("id"\) ON DELETE CASCADE/);
        expect(sql).toMatch(/'tool_amigo_secreto', 'amigo-secreto', 'Amigo secreto', '[^']+', 'amigo-secreto', 'utility', true, true, 34,/);
        expect(sql).toContain('ON CONFLICT ("slug") DO NOTHING');
        expect(sql).not.toMatch(/mail|phone|\bip\b/i);
        const esquema = readFileSync("prisma/schema.prisma", "utf8");
        expect(esquema).toMatch(/model SecretSantaGroup \{[^}]*adminHash\s+String\s+@unique[^}]*deleteAfter\s+DateTime/);
        expect(esquema).toMatch(/model SecretSantaMember \{[^}]*secretHash\s+String\s+@unique[^}]*onDelete: Cascade/);
        expect(esquema).toMatch(/model SecretSantaMember \{[^}]*alsoOpenedAt\s+DateTime\?/);
        expect(sql).toContain('"alsoOpenedAt" TIMESTAMP(3),');
    });
});

test.describe("amigo secreto: secretos y sesión", () => {
    test.beforeAll(() => { process.env.ENCRYPTION_KEY ??= "prueba"; });

    test("el secreto de cada participante sale del de organizador, siempre igual y distinto por persona", () => {
        const o = secretoNuevo();
        expect(o).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(secretoNuevo()).not.toBe(o);
        const a = secretoDeParticipante(o, "cm1");
        expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(secretoDeParticipante(o, "cm1")).toBe(a);
        expect(secretoDeParticipante(o, "cm2")).not.toBe(a);
        expect(secretoDeParticipante(secretoNuevo(), "cm1")).not.toBe(a);
        expect(huella(a)).toMatch(/^[0-9a-f]{64}$/);
        expect(huella(a)).not.toContain(a);
        expect(idGrupoNuevo()).toMatch(/^[abcdefghjkmnpqrstuvwxyz23456789]{10}$/);
    });
    test("el enlace lleva el secreto solo en el fragmento, y el fragmento se lee de vuelta", () => {
        const s = secretoNuevo();
        const url = new URL(enlace("https://devnico.cl/", "p", s));
        expect(url.pathname).toBe("/amigo-secreto/entrar");
        expect(url.search).toBe("");
        expect(url.hash).toBe(`#p.${s}`);
        expect(leerFragmento(url.hash)).toEqual({ tipo: "p", secreto: s });
        expect(leerFragmento(`o.${s}`)).toEqual({ tipo: "o", secreto: s });
        for (const malo of ["", "#", "x.abc", `p.${s.slice(1)}`, `q.${s}`, `p.${s}a`, `p.${s.slice(1)}!`]) expect(leerFragmento(malo)).toBeNull();
    });
    test("la sesión firmada vuelve igual, y cualquier cambio la anula", () => {
        const s = conEntrada(null, { g: "abc2345678", m: "cm1" });
        expect(s.nav).toMatch(/^[A-Za-z0-9_-]{22}$/);
        const valor = firmar(s);
        expect(verificar(valor)).toEqual(s);
        const otro = valor.slice(0, 5) + (valor[5] === "A" ? "B" : "A") + valor.slice(6);
        expect(verificar(otro)).toBeNull();
        expect(verificar(valor.split(".")[0])).toBeNull();
        expect(verificar(undefined)).toBeNull();
        expect(verificar("")).toBeNull();
        expect(verificar("a.b.c")).toBeNull();
        // Un cuerpo bien firmado con otra clave tampoco sirve.
        const cuerpo = Buffer.from(JSON.stringify({ nav: "x", entradas: [{ g: "abc2345678", o: "secreto" }] })).toString("base64url");
        expect(verificar(`${cuerpo}.${createHmac("sha256", "otra-clave").update(`amigo-secreto.v1.${cuerpo}`).digest("base64url")}`)).toBeNull();
    });
    test("la sesión guarda las 12 entradas más recientes, una por grupo y papel, y no cambia de navegador", () => {
        let s = conEntrada(null, { g: "g0", m: "m0" });
        const nav = s.nav;
        for (let i = 1; i <= 12; i++) s = conEntrada(s, { g: `g${i}`, m: `m${i}` });
        expect(s.entradas).toHaveLength(12);
        expect(s.entradas[0]).toEqual({ g: "g12", m: "m12" });
        expect(s.entradas.some((e) => e.g === "g0")).toBe(false);
        expect(s.nav).toBe(nav);
        s = conEntrada(s, { g: "g5", m: "otra" });
        expect(s.entradas.filter((e) => e.g === "g5")).toEqual([{ g: "g5", m: "otra" }]);
        s = conEntrada(s, { g: "g5", o: "secreto" });
        expect(s.entradas.filter((e) => e.g === "g5")).toHaveLength(2);
        expect(sinGrupo(s, "g5").entradas.some((e) => e.g === "g5")).toBe(false);
        expect(sinParticipante(s, "g5").entradas.filter((e) => e.g === "g5")).toEqual([{ g: "g5", o: "secreto" }]);
        expect(sinParticipante(s, "g5").entradas).toHaveLength(s.entradas.length - 1);
    });
});

test("amigo secreto: su API cuenta aparte del resto en el límite del proxy", () => {
    expect(reglaLimite("/api/amigo-secreto/entrar")).toEqual({ categoria: "api", cuenta: "amigo", limite: 240, ventanaMs: 60_000 });
    expect(reglaLimite("/api/amigo-secreto/grupos/abc/deseos").cuenta).toBe("amigo");
    expect(reglaLimite("/api/contact").cuenta).toBe("api");
    expect(claveLimiteProxy("203.0.113.7", "/api/amigo-secreto/entrar")).toBe("ratelimit:203.0.113.7:amigo");
});
