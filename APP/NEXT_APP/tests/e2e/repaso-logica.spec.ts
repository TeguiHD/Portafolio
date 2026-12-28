import { test, expect } from "@playwright/test";
import { aTexto, deTexto, paraAnki } from "@/lib/repaso/archivo";
import { antesDeLaPrueba, calendario, cola, dentroDe, diaLocal, NUEVAS_AL_DIA, opciones, proxima, responder, type Tarjeta } from "@/lib/repaso/calendario";
import { APUNTES_DE_EJEMPLO } from "@/lib/repaso/ejemplo";
import { deLoMarcado, palabras, preguntas, sirve, tapar } from "@/lib/repaso/preguntas";

const MIN = 60_000, HORA = 60 * MIN, DIA = 24 * HORA, ahora = new Date(2027, 2, 10, 9, 0);
const tapadas = (t: string) => preguntas(t).map((p) => p.frase.slice(p.de, p.a));

test.describe("Repasar apuntes: qué se pregunta", () => {
    test("los apuntes de muestra dan sus definiciones y el nombre propio", () => {
        expect(tapadas(APUNTES_DE_EJEMPLO)).toEqual(["Corazón", "Aurículas", "Ventrículos", "arterias", "venas", "aorta", "hemoglobina", "William Harvey", "sístole"]);
    });
    test("lo tapado sale siempre tal cual de los apuntes: nada se inventa", () => {
        const plano = APUNTES_DE_EJEMPLO.replace(/\s+/g, " ");
        for (const p of preguntas(APUNTES_DE_EJEMPLO)) { expect(plano).toContain(p.frase); expect(p.frase.slice(p.de, p.a).trim()).toBe(p.frase.slice(p.de, p.a)); expect(p.a).toBeGreaterThan(p.de); }
    });
    for (const [que, t] of [
        ["sin sujeto", "Fue descubierto por Walther Flemming, que entre 1879 y 1882 describió cómo se dividían las células."],
        ["apunta a lo anterior", "La región de interacción entre ambos vientos se denomina heliopausa y marca el límite del Sol."],
        ["un genérico que nadie nombró", "El término sirvió en principio para René Wellek como una forma genérica de pensar y sentir."],
        ["pregunta", "¿La mitosis es la división del núcleo de la célula en dos núcleos con igual información?"],
        ["cortada", "la mitosis es la división del núcleo de la célula en dos núcleos con igual información."],
    ] as const) test(`una frase que sola no se entiende no se usa: ${que}`, () => { expect(sirve(t)).toBe(false); });
    test("una frase que empieza con «El» o «En» no se confunde con «e» o «o»", () => { expect(tapadas("El encéfalo es la parte del sistema nervioso central que está protegida por los huesos del cráneo.")).toEqual(["encéfalo"]); });
    test("no se pregunta lo que la misma frase regala, ni una lista disfrazada de definición", () => {
        expect(tapadas("Derecho constitucional: la Constitución de cada Estado fija las bases del Derecho penal.")).toEqual([]);
        expect(tapadas("Ciencias auxiliares: estadística criminal, medicina legal y psiquiatría forense.")).toEqual([]);
        expect(tapadas("Los planetas enanos más conocidos del sistema solar son Plutón, Makemake, Haumea y Ceres.")).toEqual([]);
    });
    test("un año se pregunta solo si la frase cuenta algo que pasó", () => {
        expect(tapadas("El tratado de paz fue firmado en 1883 por los dos países después de cuatro años de guerra.")).toEqual(["1883"]);
        expect(tapadas("A partir de la década de 1960 los problemas del programa son mayormente de cálculo numérico.")).toEqual([]);
    });
    test("tocar una palabra de al lado la suma; una lejana reemplaza", () => {
        const p = { frase: "La arteria aorta sale del corazón.", de: 11, a: 16 }, w = palabras(p.frase), que = (i: number) => { const h = tapar(p, i); return p.frase.slice(h.de, h.a); };
        expect(w.map((x) => p.frase.slice(x.de, x.a))).toEqual(["La", "arteria", "aorta", "sale", "del", "corazón"]);
        expect([que(1), que(2), que(5)]).toEqual(["arteria aorta", "aorta", "corazón"]);
    });
    test("lo que se marca en los apuntes se vuelve pregunta con su frase entera", () => {
        const i = APUNTES_DE_EJEMPLO.indexOf("120 días"), p = deLoMarcado(APUNTES_DE_EJEMPLO, i - 1, i + 9)!;
        expect(p.frase).toBe("Cada glóbulo rojo vive cerca de 120 días y se fabrica en la médula ósea."); expect(p.frase.slice(p.de, p.a)).toBe("120 días");
        expect(deLoMarcado(APUNTES_DE_EJEMPLO, 5, 5)).toBeNull();
        const j = APUNTES_DE_EJEMPLO.lastIndexOf("herida"), q = deLoMarcado(APUNTES_DE_EJEMPLO, j, j + 6)!; expect(q.frase.slice(q.de, q.a)).toBe("herida");
    });
    test("un texto enorme no cuelga la página", () => { const t = `${APUNTES_DE_EJEMPLO}\n`.repeat(260).slice(0, 200_000), d = performance.now(); preguntas(t); expect(performance.now() - d).toBeLessThan(2500); });
});

test.describe("Repasar apuntes: cuándo vuelve", () => {
    const una = async (orden = 0, mazo = "m"): Promise<Tarjeta> => ({ id: `t${orden}`, mazo, orden, frase: "La mitosis divide el núcleo.", de: 3, a: 10, cuando: (await calendario()).newCard({ now: ahora }) });
    test("lo que no recordaste vuelve en minutos; lo que sabes, en días y cada vez más lejos", async () => {
        const c = await calendario(), t = await una(), mal = responder(c, t, 1, ahora), facil = responder(c, t, 4, ahora);
        expect(mal.cuando.dueAt.getTime() - ahora.getTime()).toBeLessThan(HORA); expect(facil.cuando.dueAt.getTime() - ahora.getTime()).toBeGreaterThan(DIA);
        let x = t, y = ahora, antes = 0; for (let i = 0; i < 5; i++) { x = responder(c, x, 3, y); const falta = x.cuando.dueAt.getTime() - y.getTime(); expect(falta).toBeGreaterThan(antes); antes = falta; y = x.cuando.dueAt; }
        expect(antes).toBeGreaterThan(30 * DIA); expect(antes).toBeLessThanOrEqual(366 * DIA);
    });
    test("cada botón dice cuándo vuelve, en orden", async () => { const o = opciones(await calendario(), await una(), ahora); expect(o).toHaveLength(4); expect(o[0]).toMatch(/min$/); expect(o[2]).toMatch(/días?$/); expect(o[3]).toMatch(/días?$|mes(?:es)?$/); });
    test("con fecha de prueba nada queda para después de ella", async () => {
        const c = await calendario(), prueba = "2027-03-20", limite = new Date(2027, 2, 20).getTime(); let x = await una(), y = ahora, veces = 0;
        while (y.getTime() < limite - DIA && veces < 40) { x = responder(c, x, 4, y, prueba); expect(x.cuando.dueAt.getTime()).toBeLessThan(limite); y = x.cuando.dueAt; veces++; }
        expect(veces).toBeGreaterThan(1); expect(veces).toBeLessThan(12);
        const lejos = new Date(2027, 5, 1); expect(antesDeLaPrueba(lejos, new Date(2027, 2, 25), prueba)).toEqual(lejos);
        expect(antesDeLaPrueba(lejos, new Date(2027, 2, 19, 23, 50), prueba).getTime()).toBeLessThan(limite);
    });
    test("hoy tocan las vencidas y hasta 20 nuevas, en el orden de los apuntes", async () => {
        const c = await calendario(), l = await Promise.all(Array.from({ length: 30 }, (_, i) => una(i)));
        expect(cola(l, ahora).map((t) => t.orden)).toEqual(Array.from({ length: NUEVAS_AL_DIA }, (_, i) => i));
        const tras = l.map((t, i) => (i < 5 ? responder(c, t, 4, ahora) : t)); expect(cola(tras, ahora)).toHaveLength(NUEVAS_AL_DIA - 5);
        const manana = new Date(ahora.getTime() + DIA); expect(cola(tras, manana).length).toBe(NUEVAS_AL_DIA);
    });
    test("lo que se está aprendiendo no hace esperar si no queda nada más, y al terminar dice cuándo volver", async () => {
        const c = await calendario(), t = responder(c, await una(), 1, ahora); expect(cola([t], ahora)).toEqual([t]);
        const lista = responder(c, await una(), 4, ahora); expect(cola([lista], ahora)).toEqual([]); expect(proxima([lista], ahora)).toEqual(lista.cuando.dueAt); expect(proxima([], ahora)).toBeNull();
    });
    test("los plazos se leen", () => { expect([30_000, 10 * MIN, HORA, 5 * HORA, DIA, 4.4 * DIA, 92 * DIA].map(dentroDe)).toEqual(["1 min", "10 min", "1 hora", "5 horas", "1 día", "4 días", "3 meses"]); expect(diaLocal(new Date(2027, 0, 5))).toBe("2027-01-05"); });
});

test.describe("Repasar apuntes: la copia", () => {
    const copia = async () => { const c = await calendario(), cuando = c.newCard({ now: ahora }), t: Tarjeta = { id: "a", mazo: "m", orden: 0, frase: "La mitosis divide el núcleo.", de: 3, a: 10, cuando }; return { mazos: [{ id: "m", nombre: "Biología", creado: 1, prueba: "2027-03-20" }], tarjetas: [t, responder(c, { ...t, id: "b" }, 3, ahora)] }; };
    test("se guarda y se abre igual, y lo abierto se puede seguir repasando", async () => { const c = await copia(), d = deTexto(aTexto(c))!; expect(d).toEqual(c); expect(responder(await calendario(), d.tarjetas[1]!, 3, ahora).cuando.reps).toBeGreaterThan(c.tarjetas[1]!.cuando.reps); });
    test("un archivo ajeno o dañado no entra", async () => {
        for (const x of ["", "hola", "null", "[]", "{}", '{"formato":"otro","mazos":[],"tarjetas":[]}']) expect(deTexto(x)).toBeNull();
        const c = JSON.parse(aTexto(await copia())); c.tarjetas[0].a = 999; c.tarjetas[1].cuando.dueAt = "nunca"; expect(deTexto(JSON.stringify(c))!.tarjetas).toEqual([]);
        const d = JSON.parse(aTexto(await copia())); d.tarjetas[0].mazo = "otro"; d.tarjetas[1].cuando.stability = "9"; d.mazos[0].prueba = "<b>"; const s = deTexto(JSON.stringify(d))!; expect(s.tarjetas).toEqual([]); expect(s.mazos[0]).toEqual({ id: "m", nombre: "Biología", creado: 1 });
    });
    test("para Anki, el hueco va como lo escribe Anki y nada del texto lo rompe", async () => {
        const c = await copia(), t = { ...c.tarjetas[0]!, frase: "La\tmitosis {{x::y}} divide.", de: 3, a: 10 };
        expect(paraAnki(c.mazos[0]!, [t])).toBe("#separator:tab\n#html:false\n#notetype:Cloze\n#deck:Biología\nLa {{c1::mitosis}} { {x: :y} } divide.\n");
    });
});
