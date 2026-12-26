import { expect, test } from "@playwright/test";
import { aniosDe, calcular } from "../../src/lib/empleos/calce";
import { enComun, leerCv, tituloDelAviso, tramoDe } from "../../src/lib/empleos/cv-texto";
import { leerAlertas } from "../../src/lib/empleos/oferta";

/** Cómo se lee el texto de un CV: cuatro formas comunes de escribirlo. Las personas y las empresas son inventadas. */
const HOY = new Date("2026-12-26T12:00:00Z");
const CLASICO = `Camila Rojas Fuentes
Analista de datos
camila@ejemplo.cl | +56 9 1234 5678

RESUMEN PROFESIONAL
Analista con experiencia en reportes para retail.

EXPERIENCIA LABORAL
Analista de datos | Tiendas del Sur
Marzo 2022 - Actualidad
• Armé tableros en Power BI para 40 locales.
• Automaticé cargas con Python y SQL.

Asistente administrativa | Clínica Los Aromos
01/2019 – 02/2022
• Llevé la agenda y las planillas de Excel.

EDUCACIÓN
Ingeniería en Administración, Instituto Profesional del Centro, 2018

IDIOMAS
Inglés: intermedio (B1)

HABILIDADES
Lenguajes: Python, SQL
Oficina: Excel avanzado, Power BI`;

const FECHA_PRIMERO = `Pedro Soto
Experiencia
2020 - 2023
Desarrollador full stack
Cooperativa Norte
Hice la página de socios en React y Node.js.
2018 - 2020
Soporte técnico en Redes Limarí
- Atendí a 200 usuarios.
Formación
Técnico en Informática (2015 - 2017)
Idiomas: español nativo, inglés avanzado`;

const EN_LINEA = `María Pérez, Contadora

Antecedentes laborales
Contadora, Estudio Aguirre (abril de 2016 a junio de 2021)
Cierre mensual, IVA y remuneraciones.

Jefa de contabilidad, Frutícola Maule (desde julio de 2021)
Lidero un equipo de cuatro personas.

Cursos
IFRS para pymes, 2020`;

const SIN_TITULOS = `Trabajé de vendedora en Zapatería Prat desde marzo de 2020 hasta mayo de 2024. Manejo caja, Excel e inventario.`;

test("el clásico: título, dos trabajos con sus logros, estudios, idioma y habilidades", () => {
    const { cv, conSecciones } = leerCv(CLASICO); expect(conSecciones).toBe(true); expect(cv.titulo).toBe("Analista de datos");
    expect(cv.experiencias.map((e) => [e.cargo, e.empresa, e.desde, e.hasta, e.actual, e.logros.length])).toEqual([["Analista de datos", "Tiendas del Sur", "marzo 2022", null, true, 2], ["Asistente administrativa", "Clínica Los Aromos", "01/2019", "02/2022", false, 1]]);
    expect(aniosDe(cv.experiencias, HOY)).toBeCloseTo(8, 1); expect(cv.idiomas).toEqual([{ idioma: "Inglés", nivel: "intermedio" }]);
    expect(cv.habilidades).toEqual([{ categoria: "Lenguajes", items: ["Python", "SQL"] }, { categoria: "Oficina", items: ["Excel avanzado", "Power BI"] }]);
    expect(cv.estudios[0]!.titulo).toContain("Ingeniería en Administración"); expect(cv.resumen).not.toMatch(/@|1234/);
});

test("con las fechas primero, el cargo y la empresa se leen de las líneas que siguen", () => {
    const { cv } = leerCv(FECHA_PRIMERO);
    expect(cv.experiencias.map((e) => [e.cargo, e.empresa])).toEqual([["Desarrollador full stack", "Cooperativa Norte"], ["Soporte técnico", "Redes Limarí"]]);
    expect(cv.experiencias[0]!.logros.join(" ")).toContain("React"); expect(cv.experiencias[1]!.logros).toEqual(["Atendí a 200 usuarios."]);
    expect(cv.estudios).toEqual([{ titulo: "Técnico en Informática", institucion: "" }]); expect(cv.idiomas.map((i) => `${i.idioma} ${i.nivel}`)).toEqual(["español nativo", "inglés avanzado"]);
});

test("con las fechas entre paréntesis, y un trabajo que solo dice desde cuándo", () => {
    const { cv } = leerCv(EN_LINEA);
    expect(cv.experiencias.map((e) => [e.cargo, e.empresa, e.desde, e.hasta, e.actual])).toEqual([["Contadora", "Estudio Aguirre", "abril de 2016", "junio de 2021", false], ["Jefa de contabilidad", "Frutícola Maule", "julio de 2021", null, true]]);
    expect(cv.experiencias[0]!.logros).toEqual(["Cierre mensual, IVA y remuneraciones."]); expect(aniosDe(cv.experiencias, HOY)).toBeCloseTo(10.8, 1); expect(cv.certificaciones).toEqual([{ nombre: "IFRS para pymes, 2020" }]);
});

test("un texto corrido, sin títulos, igual da los años; y uno vacío no rompe nada", () => {
    const { cv, conSecciones } = leerCv(SIN_TITULOS); expect(conSecciones).toBe(false); expect(aniosDe(cv.experiencias, HOY)).toBeCloseTo(4.3, 1);
    expect(leerCv("").cv.experiencias).toEqual([]); expect(leerCv("\n\n•\n- \n").cv.titulo).toBe("");
    const t0 = performance.now(); leerCv("a - ".repeat(40_000)); leerCv(`${"enero ".repeat(9000)}\n`); leerCv(" ".repeat(60_000) + "x"); expect(performance.now() - t0).toBeLessThan(1500);
});

test("los períodos se entienden escritos de varias formas", () => {
    for (const [t, desde, hasta] of [["Ene. 2020 – Dic. 2021", "ene. 2020", "dic. 2021"], ["2019 a la fecha", "2019", null], ["03/2018 hasta 11/2019", "03/2018", "11/2019"], ["Jan 2020 to Present", "jan 2020", null], ["desde 2021", "2021", null]] as const) expect([tramoDe(t)?.desde, tramoDe(t)?.hasta ?? null], t).toEqual([desde, hasta]);
    for (const t of ["Vendí 2.000 unidades", "Proyecto 2023", "Sala 1204 a 1300"]) expect(tramoDe(t), t).toBeNull();
});

test("el calce usa lo que dice el CV y no le inventa nada", () => {
    const oferta = { titulo: "Analista de datos", texto: "Requisitos excluyentes:\n- 3 años de experiencia como analista\n- Manejo de SQL y Power BI\n- Conocimientos de Tableau\nDeseable:\n- Inglés intermedio", tieneSueldo: false };
    const c = calcular(leerCv(CLASICO).cv, oferta, HOY), de = (re: RegExp) => c.exigencias.find((x) => re.test(x.texto))!;
    expect(de(/3 años/).cumple).toBe("si"); expect(de(/SQL/).cumple).toBe("si"); expect(de(/SQL/).evidencia).toContain("Experiencia en Tiendas del Sur"); expect(de(/Tableau/).cumple).not.toBe("si"); expect(de(/Inglés/).cumple).toBe("si"); expect(c.faltan).toContain("tableau");
});

test("un aviso que exige lo que la ley no deja pedir queda marcado, y uno inclusivo no", () => {
    const de = (texto: string) => leerAlertas({ titulo: "Cajera", texto, tieneSueldo: true }).some((a) => a.id === "discrimina");
    for (const t of ["Edad entre 25 y 35 años", "Sexo femenino", "Solo mujeres", "Buena presencia", "Enviar CV con foto", "Menores de 40 años", "De preferencia soltera"]) expect(de(t), t).toBe(true);
    for (const t of ["Buscamos sin distinción de edad, sexo femenino o masculino", "De 10 a 12 años de experiencia", "Mínimo 3 años de experiencia", "Mayor de edad", "Foto y video para redes sociales", "Hasta 15 años de experiencia"]) expect(de(t), t).toBe(false);
});

test("las palabras en común no cuentan las que lleva cualquier aviso", () => {
    expect(enComun("Experiencia en atención de cajas e inventarios", "Trabajé en atención de público e inventario")).toEqual(["atención", "inventarios"]);
    expect(tituloDelAviso("\nCajera part time\nRequisitos:")).toBe("Cajera part time"); expect(tituloDelAviso("Requisitos:\n- uno")).toBe("");
});

test("los años que pide un cargo se cuentan con ese cargo, no con cualquier trabajo", () => {
    const { cv } = leerCv("Camila Rojas\nExperiencia laboral\nAnalista de datos | Tiendas del Sur\nMarzo 2024 - Actualidad\n- Armé tableros de ventas.\nGarzona | Café Central\nEnero 2017 - Febrero 2024\n- Atendí doce mesas por turno.");
    const mide = (linea: string) => calcular(cv, { titulo: "Analista", texto: `Requisitos excluyentes:\n- ${linea}`, tieneSueldo: true }, HOY).exigencias[0]!;
    expect(mide("2 años de experiencia como analista de datos")).toMatchObject({ cumple: "si", evidencia: ["2,8 años como Analista de datos"] });
    expect(mide("5 años de experiencia como analista de datos")).toMatchObject({ cumple: "parcial", nota: "Con ese cargo tu CV muestra 2,8 años; en total suma 10" });
    expect(mide("4 años de experiencia en minería")).toMatchObject({ cumple: "parcial", nota: "Tu CV suma 10 años, pero no nombra «minería»" });
    for (const libre of ["4 años de experiencia", "4 años de experiencia en cargos similares"]) expect(mide(libre), libre).toMatchObject({ cumple: "si", evidencia: ["10 años sumados en tu experiencia"] });
});
