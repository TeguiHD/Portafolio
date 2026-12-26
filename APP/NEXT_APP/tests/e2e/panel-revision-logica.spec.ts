import { expect, test } from "@playwright/test";
import { revisar } from "../../src/modules/admin/seguridad/puntos";

const ahora = Date.parse("2026-12-25T12:00:00Z"), hace = (h: number) => new Date(ahora - h * 3_600_000);
const base = { exigidos: false, llaves: 1, dosPasos: true, otrasSesiones: 0, sinDosPasos: 0, respaldo: hace(8), ahora };

test("con todo en orden no pide nada; lo que falta va primero y dice dónde se arregla", () => {
    expect(revisar(base).every((p) => p.bien && !p.href)).toBe(true);
    const l = revisar({ ...base, llaves: 0, otrasSesiones: 2, sinDosPasos: 1, respaldo: hace(80) });
    expect(l.filter((p) => !p.bien).map((p) => p.id)).toEqual(["llave", "sesiones", "otros", "respaldo"]);
    expect(l.findIndex((p) => p.bien)).toBe(4);
    for (const p of l) if (!p.bien) { expect(p.href).toMatch(/^\/admin\//); expect(p.accion).toBeTruthy(); }
    expect(l.find((p) => p.id === "respaldo")!.detalle).toBe("El último es de hace 3 días.");
});

test("sin respaldo avisa; a quien no administra el servidor no se le menciona", () => {
    expect(revisar({ ...base, respaldo: null })[0]).toMatchObject({ id: "respaldo", bien: false });
    expect(revisar({ ...base, respaldo: undefined }).some((p) => p.id === "respaldo")).toBe(false);
});
