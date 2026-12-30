import { expect, test } from "@playwright/test";
import { aplica, ARTICULOS, diceEstado, inicio, pendientes, TOPE_MES, total, type Accion, type Puesto, type Sistema } from "../../src/modules/servicios/compras/motor";

const H = "10:00";
const si = (s: Sistema, quien: Puesto, a: Accion) => { const r = aplica(s, quien, a, H); if (!r.ok) throw new Error(r.no); return r; };
const no = (s: Sistema, quien: Puesto, a: Accion) => { const r = aplica(s, quien, a, H); expect(r.ok, JSON.stringify(a)).toBe(false); return r.ok ? "" : r.no; };

test("lo gastado al partir es lo que suman los pedidos aprobados y recibidos", () => {
    const s = inicio();
    expect(s.gastado).toBe(s.pedidos.filter((p) => p.estado !== "espera" && p.estado !== "rechazado").reduce((n, p) => n + total(p), 0));
    expect(new Set(s.pedidos.map((p) => p.folio)).size).toBe(s.pedidos.length);
});

test("un pedido recorre los tres puestos, cambia la bodega y deja escrito quién hizo qué", () => {
    const antes = inicio(), copia = structuredClone(antes);
    const a = si(antes, "taller", { que: "pedir", articulo: "cable", cuantos: 3, para: " Turno de noche " });
    expect(a.sigue).toBe("jefatura"); const folio = a.sistema.pedidos[0]!.folio; expect(folio).toBe(119); expect(a.sistema.pedidos[0]!.para).toBe("Turno de noche"); expect(pendientes(a.sistema, "jefatura")).toBe(2);
    const b = si(a.sistema, "jefatura", { que: "aprobar", folio }); expect(b.sigue).toBe("bodega"); expect(b.sistema.gastado).toBe(antes.gastado + 3 * 24_990);
    const c = si(b.sistema, "bodega", { que: "recibir", folio, cuantos: 2 }); expect(c.sigue).toBeUndefined(); expect(diceEstado(c.sistema.pedidos[0]!)).toBe("Llegaron 2 de 3"); expect(c.sistema.stock.cable).toBe(7);
    const d = si(c.sistema, "bodega", { que: "recibir", folio, cuantos: 1 }); expect(d.sistema.pedidos[0]!.estado).toBe("recibido"); expect(d.sistema.stock.cable).toBe(8);
    expect(d.sistema.pasos.slice(0, 4).map((p) => p.quien)).toEqual(["bodega", "bodega", "jefatura", "taller"]);
    expect(antes, "el sistema recibido no cambia").toEqual(copia);
});

test("cada puesto hace solo lo suyo, aunque la pantalla se lo ofreciera", () => {
    const s = inicio();
    for (const quien of ["taller", "bodega"] as const) expect(no(s, quien, { que: "aprobar", folio: 118 })).toBe("Eso lo hace Jefatura.");
    expect(no(s, "jefatura", { que: "recibir", folio: 117, cuantos: 1 })).toBe("Eso lo hace Bodega.");
    expect(no(s, "jefatura", { que: "pedir", articulo: "cable", cuantos: 1, para: "x" })).toBe("Eso lo hace Taller.");
});

test("no se aprueba sobre el tope, ni dos veces, ni se rechaza sin motivo", () => {
    const s = inicio(), caro = si(s, "taller", { que: "pedir", articulo: "taladro", cuantos: 5, para: "Obra" }).sistema;
    expect(no(caro, "jefatura", { que: "aprobar", folio: 119 })).toBe("Cuesta $449.950 y este mes quedan $446.520.");
    const uno = si(caro, "jefatura", { que: "aprobar", folio: 118 }).sistema; expect(uno.gastado).toBeLessThanOrEqual(TOPE_MES);
    expect(no(uno, "jefatura", { que: "aprobar", folio: 118 })).toBe("Ese pedido ya se respondió.");
    expect(no(uno, "jefatura", { que: "rechazar", folio: 119, motivo: "  " })).toContain("Falta el motivo");
    const r = si(uno, "jefatura", { que: "rechazar", folio: 119, motivo: "El próximo mes" }); expect(diceEstado(r.sistema.pedidos[0]!)).toBe("Rechazado: El próximo mes"); expect(r.sistema.gastado).toBe(uno.gastado);
});

test("cantidades imposibles, artículos que no existen y pedidos sin aprobar no pasan", () => {
    const s = inicio();
    for (const cuantos of [0, -2, 1.5, Number.NaN, 201]) no(s, "taller", { que: "pedir", articulo: "cable", cuantos, para: "x" });
    no(s, "taller", { que: "pedir", articulo: "constructor", cuantos: 1, para: "x" }); no(s, "taller", { que: "pedir", articulo: "cable", cuantos: 1, para: " " });
    for (const cuantos of [0, 41, Number.NaN]) no(s, "bodega", { que: "recibir", folio: 117, cuantos });
    no(s, "bodega", { que: "recibir", folio: 118, cuantos: 1 }); no(s, "bodega", { que: "recibir", folio: 999, cuantos: 1 });
    expect(Object.keys(s.stock).sort()).toEqual(ARTICULOS.map((a) => a.id).sort());
});
