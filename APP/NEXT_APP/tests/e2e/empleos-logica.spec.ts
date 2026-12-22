import { expect, test } from "@playwright/test";
import { detectar } from "../../src/lib/empleos/habilidades";
import { aniosPedidos, desdeChile, htmlATexto, leerAlertas, leerExigencias, seniorityDe } from "../../src/lib/empleos/oferta";
import { aniosDe, calcular, enMeses, queAprender, type CvParaCalce } from "../../src/lib/empleos/calce";
import { invento, revisarCambios, sinClaves } from "../../src/lib/empleos/cambios";
import { aLiquido, enPesosAlMes, escribirSueldo, leerSueldo, mejora, percentil } from "../../src/lib/empleos/sueldo-oferta";
import { PARAMETROS_SUELDO } from "../../src/lib/chile/parametros";
import { leerJson } from "../../src/lib/json-ia";
import { relevancia } from "../../src/lib/empleos/portales";

/** Postulaciones: leer lo que pide un cargo, compararlo con el CV, frenar lo inventado y llevar el sueldo a líquido. */
const HOY = new Date(2026, 11, 21);
const CV: CvParaCalce = {
    titulo: "Desarrollador full stack", resumen: "Desarrollador con experiencia en Next.js y PostgreSQL.", ubicacion: "Santiago, Chile",
    habilidades: [{ categoria: "Frontend", items: ["React", "Next.js", "TypeScript"] }, { categoria: "Datos", items: ["PostgreSQL"] }],
    experiencias: [
        { cargo: "Desarrollador", empresa: "Municipalidad", desde: "2023-01", hasta: null, actual: true, descripcion: "Sistema de asistencia para 300 funcionarios con Next.js", logros: ["Reduje de 3 días a 2 horas el cierre mensual", "Despliegue con Docker"] },
        { cargo: "Soporte TI", empresa: "Colegio", desde: "2022-07", hasta: "2023-06", actual: false, descripcion: "Mesa de ayuda", logros: [] },
    ],
    proyectos: [{ nombre: "Portafolio", descripcion: "Sitio con 40 herramientas", tecnologias: ["Next.js", "Redis"] }],
    estudios: [{ titulo: "Ingeniería en Informática", institucion: "UBO" }], certificaciones: [], idiomas: [{ idioma: "Inglés", nivel: "B1" }],
};
const OFERTA = `Requisitos excluyentes
• 5 o más años de experiencia en desarrollo Full Stack.
• Experiencia sólida con React, Next.js y TypeScript en producción.
• Experiencia desarrollando backend con Node.js (servicios y APIs).
• Comunicación clara, autonomía y trabajo en equipo.
• Residir en Latinoamérica.
Requisitos deseables
• NestJS o Express.
• Bases de datos PostgreSQL o MongoDB.
• Inglés avanzado.
Funciones del cargo
• Desarrollar funcionalidades de punta a punta y publicarlas con Docker.
Beneficios
• Clases de Python y Kubernetes.`;

test.describe("diccionario", () => {
    test("reconoce formas distintas y no confunde palabras comunes", () => {
        expect(detectar("ReactJS, Node.js, C#, .NET Core y C++")).toEqual(expect.arrayContaining(["react", "node", "csharp", "dotnet", "cpp"]));
        expect(detectar("Go beyond the rest and express your ideas")).toEqual([]);
        expect(detectar("Experience with Go and Rust")).toEqual(expect.arrayContaining(["go", "rust"]));
        expect(detectar("javascript")).not.toContain("java");
        expect(detectar("We will go to market")).toEqual([]);
        expect(detectar("Next.js")).toEqual(["nextjs"]);
    });
});

test.describe("leer la oferta", () => {
    test("HTML a texto: una línea por ítem, entidades y nada de scripts", () => {
        expect(htmlATexto("<ul><li>Uno &amp; dos</li><li>Tres&nbsp;m&aacute;s &#8211; fin</li></ul><script>alert(1)</script>")).toBe("• Uno & dos\n• Tres más – fin");
        expect(htmlATexto("&lt;img src=x&gt; &#0; &#55296;")).toContain("<img src=x>");
    });
    test("separa excluyente, deseable y funciones; los beneficios no piden nada", () => {
        const x = leerExigencias(OFERTA);
        expect(x.filter((e) => e.tipo === "excluyente")).toHaveLength(5);
        expect(x.filter((e) => e.tipo === "deseable")).toHaveLength(3);
        expect(x.filter((e) => e.tipo === "funcion").flatMap((e) => e.habilidades)).toEqual(["docker"]);
        expect(x.flatMap((e) => e.habilidades)).not.toContain("kubernetes");
    });
    test("«A o B» se cumple con una; «A, B y C» las pide todas", () => {
        const x = leerExigencias(OFERTA);
        expect(x.find((e) => e.texto.startsWith("NestJS"))!.cualquiera).toBe(true);
        expect(x.find((e) => e.texto.includes("React, Next.js"))!.cualquiera).toBe(false);
    });
    test("un aviso en párrafo y uno en inglés también se leen", () => {
        expect(leerExigencias("Buscamos desarrollador con 3 años de experiencia en Python. Ideal manejo de AWS.").length).toBeGreaterThan(0);
        const en = leerExigencias("Requirements:\n- 5+ years of experience with Next.js\n- Based in Colombia or Mexico\nNice to have:\n- GraphQL");
        expect(en.map((e) => [e.tipo, e.clase])).toEqual([["excluyente", "habilidad"], ["excluyente", "ubicacion"], ["deseable", "habilidad"]]);
        expect(en[0]!.anios).toBe(5);
    });
    test("años: toma el menor del rango y no la trayectoria de la empresa", () => {
        expect(aniosPedidos("2 a 4 años en desarrollo")).toBe(2);
        expect(aniosPedidos("3+ years")).toBe(3);
        expect(aniosPedidos("Empresa con 25 años en el mercado")).toBeUndefined();
        expect(aniosPedidos("tres años o más")).toBe(3);
    });
    test("desde Chile: solo dice que no cuando la oferta lo dice", () => {
        expect(desdeChile(["Remote"], "Based in Colombia or Mexico.").puede).toBe(false);
        expect(desdeChile([], "Residir en Latinoamérica.").puede).toBe(true);
        expect(desdeChile(["Chile"], "").puede).toBe(true);
        expect(desdeChile(["Remote"], "Great team").puede).toBeNull();
    });
    test("alertas: junior con muchos años, sin sueldo, muchos postulantes y cobros por postular", () => {
        const a = leerAlertas({ titulo: "Desarrollador Junior", texto: "Requisitos\n• 4 años de experiencia en Java\n• Debes pagar una capacitación inicial", tieneSueldo: false, postulantes: 423, publicada: new Date(2026, 9, 1) }, undefined, HOY).map((x) => x.id);
        expect(a).toEqual(expect.arrayContaining(["junior", "sueldo", "muchos", "antigua", "estafa"]));
        expect(leerAlertas({ titulo: "Dev", texto: OFERTA, tieneSueldo: true }, undefined, HOY)).toEqual([]);
        expect(seniorityDe("Desarrollador Semi Senior")).toBe("semi");
    });
});

test.describe("calce con el CV", () => {
    test("fechas del CV y años sin contar dos veces lo que se cruza", () => {
        expect(enMeses("mayo 2023")).toBe(enMeses("2023-05"));
        expect(enMeses("05/2023")).toBe(enMeses("2023-05"));
        expect(enMeses("sin fecha")).toBeNull();
        expect(aniosDe(CV.experiencias, HOY)).toBeCloseTo(4.5, 1);
    });
    test("mide cada exigencia con su evidencia y lo que falta", () => {
        const c = calcular(CV, { titulo: "Full stack", texto: OFERTA, tieneSueldo: true }, HOY);
        const de = (t: string) => c.exigencias.find((e) => e.texto.includes(t))!;
        expect(de("React, Next.js").cumple).toBe("si");
        expect(de("5 o más").cumple).toBe("parcial");
        expect(de("Node.js").cumple).toBe("parcial");
        expect(de("Node.js").nota).toContain("Next.js");
        expect(de("PostgreSQL").cumple).toBe("si");
        expect(de("Inglés").cumple).toBe("no");
        expect(de("Residir").cumple).toBe("si");
        expect(de("Comunicación").cumple).toBe("revisar");
        expect(de("Docker").evidencia).toEqual(["Experiencia en Municipalidad"]);
        expect(c.faltan).toContain("node");
        expect(c.puntaje).toBeGreaterThan(55); expect(c.puntaje).toBeLessThan(85);
        expect(c.decision).toBe("adapta");
    });
    test("un CV vacío o un aviso vacío no rompen nada", () => {
        const nada: CvParaCalce = { titulo: "", resumen: null, habilidades: [], experiencias: [], proyectos: [], estudios: [], certificaciones: [], idiomas: [] };
        expect(calcular(nada, { titulo: "", texto: OFERTA, tieneSueldo: false }, HOY).decision).toBe("pasa");
        expect(calcular(CV, { titulo: "Dev", texto: "", tieneSueldo: false }, HOY).puntaje).toBe(0);
        expect(calcular(CV, { titulo: "Dev", texto: "", tieneSueldo: false }, HOY).motivo).toContain("casi no dice");
    });
    test("si la oferta no acepta gente de Chile, no la recomienda aunque calce", () => {
        expect(calcular(CV, { titulo: "Dev", texto: "Requirements\n- React and TypeScript\n- Must be based in the United States", tieneSueldo: true }, HOY).decision).toBe("pasa");
    });
    test("qué aprender: primero lo excluyente, con menos horas si ya sabe algo cercano", () => {
        const c = calcular(CV, { titulo: "Full stack", texto: OFERTA + "\nRequisitos\n• Kubernetes\n• Rust", tieneSueldo: true }, HOY);
        const p = queAprender(c, ["nextjs", "docker"]);
        expect(p[0]!.pedida).toBe("excluyente");
        expect(p.find((x) => x.id === "kubernetes")!.base).toBe("Docker");
        expect(p.findIndex((x) => x.id === "node")).toBeLessThan(p.findIndex((x) => x.id === "rust"));
    });
});

test.describe("control de lo que propone la IA", () => {
    const P = { aniosCv: 4.5, cargo: "Desarrollador Full Stack", empresa: "WiTI" };
    test("descarta tecnologías, cifras y nombres que el CV no tiene", () => {
        expect(invento(CV, "e0", "Sistema de asistencia con API en Node.js", P)).toContain("Node.js");
        expect(invento(CV, "e0", "Sistema de asistencia para 500 funcionarios", P)).toContain("500");
        expect(invento(CV, "e0", "Sistema de asistencia con Redis", P)).toContain("Redis");
        expect(invento(CV, "cv", "Desarrollador que trabajó con equipos de Falabella", P)).toContain("Falabella");
        expect(invento(CV, "cv", "Quiero sumarme a WiTI", P)).toContain("empresa");
    });
    test("deja pasar una redacción mejor de lo mismo", () => {
        expect(invento(CV, "e0", "Construí con Next.js el sistema de asistencia que usan 300 funcionarios", P)).toBeNull();
        expect(invento(CV, "cv", "Desarrollador full stack con 4 años en Next.js, TypeScript y PostgreSQL. Reduje de 3 días a 2 horas un cierre mensual.", P)).toBeNull();
    });
    test("revisa la lista completa: acepta, descarta con motivo e ignora lo mal formado", () => {
        const r = revisarCambios([
            { donde: "e0", campo: "descripcion", despues: "Construí con Next.js el sistema de asistencia de 300 funcionarios", porque: "Parte por el resultado" },
            { donde: "p0", campo: "descripcion", despues: "Sitio con 40 herramientas y agentes de IA", porque: "" },
            { donde: "e0", campo: "logros", despues: ["Reduje de 3 días a 2 horas el cierre mensual"], porque: "" },
            { donde: "e9", campo: "descripcion", despues: "x" }, { donde: "cv", campo: "email", despues: "x@x.cl" }, null, "texto",
        ], CV, P);
        expect(r.cambios.map((c) => c.donde + c.campo)).toEqual(["e0descripcion"]);
        expect(r.descartados).toHaveLength(2);
        expect(revisarCambios("no es lista", CV, P)).toEqual({ cambios: [], descartados: [] });
    });
    test("avisa de lo inventado aunque ese campo ya tenga un cambio bueno", () => {
        const r = revisarCambios([
            { donde: "e0", campo: "descripcion", despues: "Construí con Next.js el sistema de asistencia de 300 funcionarios" },
            { donde: "e0", campo: "descripcion", despues: "Sistema de asistencia con Kubernetes para 5.000 usuarios" },
        ], CV, P);
        expect(r.cambios).toHaveLength(1);
        expect(r.descartados[0]?.motivo).toContain("Kubernetes");
    });
    test("lee el JSON aunque venga con cercas o razonamiento", () => {
        expect(leerJson("<think>{no}</think>```json\n{\"a\":1}\n```")).toEqual({ a: 1 });
        expect(leerJson("sin json")).toBeNull();
        expect(leerJson("[1]")).toBeNull();
    });
});

test.describe("sueldos", () => {
    const C = { dolar: 950, euro: 1030, uf: 41_000 }, P = { ...PARAMETROS_SUELDO, uf: 41_000, utm: 70_000 };
    test("lee las formas habituales", () => {
        expect(leerSueldo("Sueldo líquido entre $1.800.000 y $2.200.000")).toEqual({ min: 1_800_000, max: 2_200_000, moneda: "CLP", periodo: "MES", liquido: true });
        expect(leerSueldo("$75k - $95k", true)).toEqual({ min: 75_000, max: 95_000, moneda: "USD", periodo: "ANIO", liquido: false });
        expect(leerSueldo("$35,3k- $52k", true)).toMatchObject({ min: 35_300, max: 52_000, periodo: "ANIO" });
        expect(leerSueldo("$14 - $20/hour", true)).toMatchObject({ min: 14, max: 20, moneda: "USD", periodo: "HORA" });
        expect(leerSueldo("$3.5k–$5k/month", true)).toMatchObject({ min: 3500, max: 5000, periodo: "MES" });
        expect(leerSueldo("Renta: 60 UF bruto mensual")).toMatchObject({ min: 60, moneda: "UF", liquido: false });
        expect(leerSueldo("Salary: USD 3,000 per month")).toMatchObject({ min: 3000, moneda: "USD", periodo: "MES" });
    });
    test("escrito a mano se entiende sin el signo, y los portales no lo adivinan", () => {
        const pesos = (min: number, max: number, liquido: boolean) => ({ min, max, moneda: "CLP", periodo: "MES", liquido });
        expect(leerSueldo("1.500.000 líquidos", "mano")).toEqual(pesos(1_500_000, 1_500_000, true));
        expect(leerSueldo("1950000", "mano")).toEqual(pesos(1_950_000, 1_950_000, false));
        expect(leerSueldo("800 a 900 mil líquidos", "mano")).toEqual(pesos(800_000, 900_000, true));
        expect(leerSueldo("1,5 a 2 millones", "mano")).toEqual(pesos(1_500_000, 2_000_000, false));
        expect(leerSueldo("UF 45", "mano")).toMatchObject({ min: 45, moneda: "UF" });
        expect(leerSueldo("USD 3.000 al mes", "mano")).toMatchObject({ min: 3000, moneda: "USD", periodo: "MES" });
        for (const t of ["lo que corresponda", "3.000", "a convenir", "2 años"]) expect(leerSueldo(t, "mano"), t).toBeNull();
        expect(leerSueldo("120,000 - 150,000", true)).toBeNull();
    });
    test("no inventa sueldos con otras cifras de plata", () => {
        expect(leerSueldo("Vendemos más de $5.000.000 al mes")).toBeNull();
        expect(leerSueldo("Bono de $300.000 y aguinaldo")).toBeNull();
        expect(leerSueldo("Raised $20M in funding")).toBeNull();
        expect(leerSueldo("")).toBeNull();
    });
    test("a líquido: contrato con descuentos, honorarios con la retención del año", () => {
        const s = { min: 2000, max: 3000, moneda: "USD", periodo: "MES", liquido: false } as const;
        expect(enPesosAlMes(2000, s, C)).toBe(1_900_000);
        expect(aLiquido(s, "honorarios", C, P, 2026).min).toBe(Math.round(1_900_000 * 0.8475));
        const l = aLiquido(s, "contrato", C, P, 2026);
        expect(l.min).toBeGreaterThan(1_450_000); expect(l.min).toBeLessThan(1_600_000);
        expect(aLiquido({ ...s, liquido: true }, "contrato", C, P).min).toBe(1_900_000);
        expect(mejora(1_500_000, { min: 1_800_000, max: 2_100_000, vinculo: "contrato" })).toEqual({ min: 300_000, max: 600_000, pctMin: 20, pctMax: 40 });
        expect(mejora(0, l)).toBeNull();
        expect(escribirSueldo(s)).toBe("US$2.000 a US$3.000 al mes");
    });
    test("percentiles", () => {
        expect(percentil([], 0.5)).toBeNull();
        expect(percentil([3, 1, 2], 0.5)).toBe(2);
        expect(percentil([10, 20], 0.5)).toBe(15);
    });
});

test.describe("buscar en los portales", () => {
    const o = (titulo: string, texto = "") => ({ titulo, texto });
    test("«full stack», «full-stack» y «fullstack» son lo mismo, y manda el título", () => {
        for (const t of ["Full Stack Developer", "Desarrollador Full-Stack", "Ingeniero Fullstack"]) expect(relevancia("full stack", o(t)), t).toBe(2);
        expect(relevancia("desarrollador full stack", o("Senior Fullstack Engineer"))).toBe(2);
        expect(relevancia("full stack", o("Backend Engineer", "You will join a full-stack team"))).toBe(1);
    });
    test("deja fuera lo que no trata del tema", () => {
        expect(relevancia("full stack", o("Remote Office Assistant", "Full time. Stack boxes and answer calls."))).toBe(0);
        expect(relevancia("go", o("Account Manager", "Experience with Google Ads and Mongo"))).toBe(0);
        expect(relevancia("go", o("Backend Engineer", "You write Go every day"))).toBe(1);
        expect(relevancia("c++", o("Firmware Engineer", "Strong C++ skills"))).toBe(1);
        expect(relevancia("ingeniero", o("Bookkeeper", "Trabajarás con el ingeniero a cargo"))).toBe(0);
        expect(relevancia("react (", o("React Developer"))).toBe(2);
    });
});

test.describe("criterio de la decisión", () => {
    const oferta = (titulo: string, texto: string) => ({ titulo, texto, tieneSueldo: true });
    test("no recomienda una práctica a quien ya tiene experiencia", () => {
        const c = calcular(CV, oferta("Practicante de desarrollo", "Requisitos:\n• React\n• TypeScript\n• PostgreSQL"), HOY);
        expect(c.puntaje).toBe(100);
        expect(c.decision).toBe("pasa");
        expect(c.alertas.map((a) => a.id)).toContain("nivel");
    });
    test("una oferta presencial en otro país se descarta; remota o en Chile, no", () => {
        const texto = "Requisitos:\n• React\n• TypeScript\n• PostgreSQL", en = (ubicaciones: string[], presencial: boolean) => calcular(CV, { ...oferta("Desarrollador", texto), ubicaciones, presencial }, HOY);
        expect(en(["Mexico"], true).decision).toBe("pasa");
        expect(en(["Mexico"], true).motivo).toContain("México");
        expect(en(["United Kingdom"], true).decision).toBe("pasa");
        for (const u of [["Chile", "Mexico"], ["Chile"], ["Santiago"], []]) expect(en(u, true).decision, u.join()).toBe("postula");
        expect(en(["Remote"], false).decision).toBe("postula");
    });
    test("con casi nada concreto pide leer antes de postular", () => {
        const c = calcular(CV, oferta("Asistente remoto", "Requisitos:\n• Manejo de React"), HOY);
        expect(c.decision).toBe("adapta");
        expect(c.motivo).toContain("nada concreto");
    });
});

test("la lectura no muestra las claves internas del CV (e0, p1): dice la empresa o el proyecto", () => {
    const cv = { experiencias: [{ empresa: "Municipalidad de Prueba" }, { empresa: "Acme SpA" }], proyectos: [{ nombre: "Reservas" }] };
    expect(sinClaves("En la descripción de e0 menciona los endpoints, y en P0 el despliegue.", cv)).toBe("En la descripción de Municipalidad de Prueba menciona los endpoints, y en Reservas el despliegue.");
    // Lo que no es una clave de este CV queda igual.
    expect(sinClaves("Usa e5, S3, p2p y EC2.", cv)).toBe("Usa e5, S3, p2p y EC2.");
});
