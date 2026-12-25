import { expect, test } from "@playwright/test";
import { cruzar, grupoValido, inicial, LLEGADA, resolver } from "../../src/modules/investigacion/acertijo/rio";

/** El cruce del río de «The Illusion of Thinking» (Apple, 2025): N actores, N agentes y un bote para k. */
test.describe("acertijo", () => {
    test("un actor no puede estar con un agente ajeno si el suyo no está", () => {
        // Bits 0..N-1: actores; N..2N-1: agentes. Con N = 3.
        const actor = (i: number) => 1 << i, agente = (i: number) => 1 << (3 + i);
        expect(grupoValido(actor(0) | actor(1), 3)).toBe(true);
        expect(grupoValido(agente(0) | agente(2), 3)).toBe(true);
        expect(grupoValido(actor(0) | agente(0), 3)).toBe(true);
        expect(grupoValido(actor(0) | agente(1), 3)).toBe(false);
        expect(grupoValido(actor(0) | agente(0) | agente(1), 3)).toBe(true);
        expect(grupoValido(actor(0) | actor(1) | agente(1), 3)).toBe(false);
    });

    test("los largos más cortos calzan con los que da el estudio y con los de Lawsen y Dellibarda", () => {
        expect(resolver(2, 2).pasos?.length).toBe(5);
        expect(resolver(3, 2).pasos?.length).toBe(11);
        expect(resolver(4, 3).pasos?.length).toBe(9);
        expect(resolver(5, 3).pasos?.length).toBe(11);
    });

    test("con un bote para 3, seis parejas o más no tienen solución; con uno para 4 sí", () => {
        for (const n of [6, 7]) { const r = resolver(n, 3); expect(r.pasos, `N=${n}`).toBeNull(); expect(r.estados).toBeGreaterThan(10); }
        expect(resolver(4, 2).pasos).toBeNull();
        expect(resolver(6, 4).pasos).not.toBeNull();
    });

    test("cada solución que entrega se puede jugar paso a paso y termina con todos al otro lado", () => {
        for (const [n, k] of [[3, 2], [5, 3], [6, 4]] as const) {
            let e = inicial(); const r = resolver(n, k);
            for (const g of r.pasos!) { const s = cruzar(e, g, n, k); if (!s.ok) throw new Error(`${n},${k}: ${s.motivo}`); e = s.estado; }
            expect(e.lado).toBe(LLEGADA(n));
            expect(e.bote).toBe(1);
        }
    });

    test("no deja cruzar un bote vacío, sobrecargado ni con gente del otro lado", () => {
        const n = 3, e = inicial();
        expect(cruzar(e, 0, n, 2).ok).toBe(false);
        expect(cruzar(e, 0b111, n, 2).ok).toBe(false);
        const ida = cruzar(e, 0b1001, n, 2); if (!ida.ok) throw new Error(ida.motivo);
        expect(cruzar(ida.estado, 0b10, n, 2).ok).toBe(false);
        // Deja al actor 1 solo con el agente 2 en la orilla de partida.
        expect(cruzar(e, (1 << 0) | (1 << 3) | 0, n, 2).ok).toBe(true);
        expect(cruzar(e, (1 << 1) | (1 << 4), n, 2).ok).toBe(true);
        expect(cruzar(e, (1 << 3) | (1 << 4), n, 2).ok).toBe(false);
    });
});
