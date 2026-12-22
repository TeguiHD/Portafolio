import { expect, test } from "@playwright/test";
import { leerSuscripcion } from "../../src/lib/push";
import { recordatorioDe } from "../../src/lib/recordatorios";
import { nombreDeEquipo } from "../../src/lib/nombre-equipo";
import { armarAviso, armarResumen, elegir, esDeNoche, horaLocal, leerPreferencias, POR_DEFECTO } from "../../src/modules/pulse/lib/avisos";
import type { PulseNewsItem } from "../../src/modules/pulse/types";

const AHORA = new Date("2026-12-21T15:00:00Z"); // mediodía en Chile
const nota = (id: string, n: Partial<PulseNewsItem> = {}): PulseNewsItem => ({ id, title: `Nota ${id}`, url: `https://x.cl/${id}`, source: `F${id}`, category: "security", publishedAt: "2026-12-21T12:00:00Z", timestampLabel: "", score: 8, idioma: "es", ...n } as PulseNewsItem);

test.describe("a quién se avisa y de qué", () => {
    test("las preferencias que llegan del navegador se limpian", () => {
        expect(leerPreferencias({ temas: ["ai", "<script>", 4], ritmo: "diario", zona: "Europe/Madrid" })).toEqual({ temas: ["ai"], ritmo: "diario", zona: "Europe/Madrid" });
        for (const malo of [null, "x", [], { temas: [], ritmo: "cada minuto", zona: "Marte/Olimpo" }]) expect(leerPreferencias(malo)).toEqual(POR_DEFECTO);
    });
    test("de noche no se avisa, según la hora de cada uno", () => {
        expect(horaLocal("America/Santiago", new Date("2026-12-22T02:30:00Z"))).toEqual({ hora: 23, fecha: "2026-12-21" });
        expect(horaLocal("Europe/Madrid", new Date("2026-12-22T02:30:00Z"))).toEqual({ hora: 3, fecha: "2026-12-22" });
        expect([22, 23, 0, 7, 8, 21].map(esDeNoche)).toEqual([true, true, true, true, false, false]);
    });
    test("interrumpe solo por lo importante, reciente, de sus temas y que no se mandó", () => {
        const p = { ...POR_DEFECTO, temas: ["security" as const] };
        const notas = [nota("a", { score: 5 }), nota("b", { category: "ai", score: 10 }), nota("c", { publishedAt: "2026-12-10T12:00:00Z" }), nota("d", { score: 7 }), nota("e", { score: 9 })];
        expect(elegir(notas, p, new Set(), AHORA)?.id).toBe("e");
        expect(elegir(notas, p, new Set(["e"]), AHORA)?.id).toBe("d");
        expect(elegir(notas, p, new Set(["e", "d"]), AHORA)).toBeNull();
    });
    test("el aviso va en español y el resumen junta tres titulares de fuentes distintas", () => {
        const a = armarAviso(nota("a", { idioma: "en", title: "Critical flaw", tituloEs: "Falla crítica", excerpt: "Long", resumenEs: "Largo", imageUrl: "/api/pulse/placeholder?x" }));
        expect(a).toMatchObject({ titulo: "Falla crítica", cuerpo: "Largo\nFa", url: "https://x.cl/a" });
        expect(a.imagen).toBeUndefined();
        const r = armarResumen([nota("a", { score: 9 }), nota("b", { source: "Fa", score: 8 }), nota("c", { score: 7 }), nota("d", { score: 3 }), nota("e", { score: 1 })], POR_DEFECTO, AHORA)!;
        expect(r.titulo).toBe("Nota a");
        expect(r.cuerpo).toBe("• Nota c\n• Nota d");
        expect(armarResumen([nota("v", { publishedAt: "2026-12-01T00:00:00Z" })], POR_DEFECTO, AHORA)).toBeNull();
    });
});

test("solo se guarda una dirección de los servicios de avisos conocidos", () => {
    const keys = { auth: "abc_-1", p256dh: "BPk" };
    expect(leerSuscripcion({ endpoint: "https://fcm.googleapis.com/fcm/send/x", keys, otro: "dato" })).toEqual({ endpoint: "https://fcm.googleapis.com/fcm/send/x", keys });
    for (const endpoint of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com.malo.cl/x", "https://127.0.0.1/x", "https://fcm.googleapis.com:8443/x", "https://a@fcm.googleapis.com/x", "file:///etc/passwd", "x"]) expect(leerSuscripcion({ endpoint, keys }), endpoint).toBeNull();
    expect(leerSuscripcion({ endpoint: "https://web.push.apple.com/x", keys: { auth: "a b", p256dh: "x" } })).toBeNull();
});

test("una entrevista se recuerda la víspera, de día, y una hora antes", () => {
    const c = { paso: "Entrevista técnica", cuando: new Date("2026-12-22T14:00:00Z"), empresa: "ACME" };
    expect(recordatorioDe(c, AHORA)).toMatchObject({ clase: "vispera", titulo: "Mañana a las 11:00: Entrevista técnica" });
    expect(recordatorioDe(c, new Date("2026-12-22T02:00:00Z")), "a las 23:00 no").toBeNull();
    expect(recordatorioDe(c, new Date("2026-12-22T13:00:00Z"))).toMatchObject({ clase: "pronto", titulo: "Entrevista técnica, a las 11:00", cuerpo: "Con ACME. Empieza en 60 minutos." });
    expect(recordatorioDe(c, new Date("2026-12-22T14:01:00Z"))).toBeNull();
});

test("nombra el equipo sin identificar a nadie", () => {
    expect(nombreDeEquipo("Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0 Mobile Safari/537.36")).toBe("Chrome en Android");
    expect(nombreDeEquipo("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605 Version/19.0 Mobile Safari/604")).toBe("Safari en iPhone");
    expect(nombreDeEquipo(null)).toBe("Navegador en otro equipo");
});
