import { expect, test } from "@playwright/test";
import { capturar, etiquetasDe, etiquetasLimpias, marcarTarea, nombrar, pareceCodigo, primerEnlace, tareas, trozos, resumir } from "../../src/modules/admin/apuntes/texto";
import { deLaPagina } from "../../src/modules/admin/apuntes/pagina";

test("la primera línea es el título y los # del final son etiquetas", () => {
    expect(capturar("Llamar a la notaría\nPedir hora para el jueves #trámites #Casa")).toEqual({ tipo: "NOTA", titulo: "Llamar a la notaría", texto: "Pedir hora para el jueves", url: null, etiquetas: ["tramites", "casa"] });
    // Una etiqueta en medio de la frase se queda en la frase.
    expect(capturar("Revisar el #hosting de mañana").titulo).toBe("Revisar el #hosting de mañana");
    expect(capturar("#idea")).toMatchObject({ titulo: "", texto: "", etiquetas: ["idea"] });
    expect(capturar("   ")).toEqual({ tipo: "NOTA", titulo: "", texto: "", url: null, etiquetas: [] });
});

test("una primera línea muy larga no se pierde: queda entera en el texto", () => {
    const largo = "palabra ".repeat(60).trim(), c = capturar(largo);
    expect(c.titulo.length).toBeLessThanOrEqual(81); expect(c.titulo.endsWith("…")).toBe(true); expect(c.texto).toBe(largo);
});

test("un enlace solo es un enlace; dentro de un texto largo, una nota que lo lleva", () => {
    expect(capturar("https://docs.nginx.com/x?a=1 #nginx")).toEqual({ tipo: "ENLACE", titulo: "", texto: "", url: "https://docs.nginx.com/x?a=1", etiquetas: ["nginx"] });
    expect(capturar("Guía de tmpfs https://docs.nginx.com/x")).toMatchObject({ tipo: "ENLACE", titulo: "Guía de tmpfs", url: "https://docs.nginx.com/x" });
    expect(capturar("Reunión\n\nVer https://a.cl y anotar lo que falta")).toMatchObject({ tipo: "NOTA", titulo: "Reunión", url: "https://a.cl/" });
});

test("los enlaces no se llevan la puntuación ni aceptan otros protocolos", () => {
    expect(primerEnlace("mira (https://es.wikipedia.org/wiki/Ñu_(animal)).")).toBe("https://es.wikipedia.org/wiki/%C3%91u_(animal)");
    expect(primerEnlace("javascript:alert(1)")).toBeNull(); expect(primerEnlace("http://localhost:3000")).toBeNull();
    const t = trozos("Ver https://a.cl/x, y (https://b.cl). Fin");
    expect(t.map((x) => x.v).join("")).toBe("Ver https://a.cl/x, y (https://b.cl). Fin");
    expect(t.filter((x) => x.que === "enlace").map((x) => x.v)).toEqual(["https://a.cl/x", "https://b.cl"]);
});

test("las etiquetas se escriben de una sola forma", () => {
    expect(etiquetasLimpias(["#Trámites", "tramites", " sitio web ", "<b>", ""])).toEqual(["tramites", "sitio-web", "b"]);
    expect(etiquetasDe("C# y #1 y /pagina#parte y #real")).toEqual(["real"]);
});

test("reconoce código y comandos sin confundir una frase", () => {
    expect(capturar("docker exec portfolio_nginx nginx -t && docker logs x").tipo).toBe("CODIGO");
    expect(pareceCodigo("const a = 1;\nexport default a;")).toBe(true);
    expect(pareceCodigo("Comprar pan; llamar a Carola; pagar la luz;")).toBe(false);
});

test("las tareas se marcan sin tocar el resto", () => {
    const t = "Lista\n- [ ] pan\n- [x] leche\nfin";
    expect(tareas(t)).toEqual([{ linea: 1, hecha: false, texto: "pan" }, { linea: 2, hecha: true, texto: "leche" }]);
    expect(marcarTarea(t, 1, true)).toBe("Lista\n- [x] pan\n- [x] leche\nfin");
    expect(marcarTarea(t, 0, true)).toBe(t);
});

test("siempre hay un nombre", () => {
    expect(nombrar({ titulo: "", texto: "hola\nchao" })).toBe("hola");
    expect(nombrar({ titulo: "", url: "https://www.sii.cl/x" })).toBe("sii.cl"); expect(nombrar({ titulo: " " })).toBe("Sin título");
});

test("saca el nombre de una página, sin fiarse de su HTML", () => {
    expect(deLaPagina(`<html><head><title>Gu&iacute;a &amp; m&aacute;s</title><meta name='description' content='Qu&#233; hacer'></head>`)).toEqual({ titulo: "Guía & más", descripcion: "Qué hacer" });
    expect(deLaPagina(`<title>Viejo</title><meta content="Nuevo &lt;b&gt;" property="og:title">`).titulo).toBe("Nuevo <b>");
    expect(deLaPagina("sin nada")).toEqual({ titulo: "", descripcion: "" });
    expect(deLaPagina(`<title>${"palabra ".repeat(60)}</title>`).titulo.length).toBeLessThanOrEqual(160);
});

test("el comienzo de un apunte se lee sin las marcas de tareas, viñetas ni títulos", () => {
    expect(resumir("- [ ] Quién aprueba los textos\n- [x] Si ya tienen fotos\n\nLlevar la propuesta.")).toBe("Quién aprueba los textos. Si ya tienen fotos. Llevar la propuesta.");
    expect(resumir("# Reunión\nHola.\n* uno")).toBe("Reunión. Hola. uno");
    expect(resumir("a - b, 3 * 4")).toBe("a - b, 3 * 4");
    expect(resumir("leche\n\npan\nHuevos")).toBe("leche, pan. Huevos");
    expect(resumir("")).toBe(""); expect(resumir("x".repeat(500))).toHaveLength(180);
});
