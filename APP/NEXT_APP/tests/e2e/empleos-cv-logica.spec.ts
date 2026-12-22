import { expect, test } from "@playwright/test";
import { revisarCv, type CvARevisar } from "../../src/lib/empleos/revision-cv";
import { leerPostulantes, parseHtml, validateVacancyUrl } from "../../src/services/job-scraper";
import { convieneInsistir, crecimiento, cuandoEs } from "../../src/app/admin/jobs/pipeline/fechas";
import { leerExigencias } from "../../src/lib/empleos/oferta";

const HOY = new Date("2026-12-21T12:00:00-03:00");
const base: CvARevisar = {
    personalInfo: { name: "Ana Rojas", title: "Desarrolladora full stack", email: "ana@example.com", phone: "+56 9 1111 1111", linkedin: "anarojas", summary: "Desarrollo sistemas web para municipios y pymes desde 2021. En el último proyecto bajé de tres días a dos horas la emisión de permisos de una municipalidad. Trabajo sobre todo con TypeScript, Next.js y PostgreSQL, y me encargo también del despliegue." },
    experience: [{ company: "Municipalidad", position: "Desarrolladora", startDate: "2023-01", endDate: null, current: true, description: "Permisos en línea con Next.js y PostgreSQL.", achievements: ["Reduje de 3 días a 2 horas la emisión de permisos.", "Migré 40.000 registros a PostgreSQL sin cortar el servicio."] }],
    education: [{ institution: "UTFSM", degree: "Ingeniería en informática" }],
    skills: [{ category: "Web", items: ["TypeScript", "Next.js", "PostgreSQL"] }],
    projects: [{ name: "Permisos", description: "Trámites municipales sin fila.", technologies: ["TypeScript", "Next.js"], url: "https://example.com" }],
    languages: [{ name: "Inglés" }],
};
const ids = (cv: CvARevisar) => revisarCv(cv, HOY).map((x) => x.id);

test.describe("Revisión del CV", () => {
    test("un CV bien hecho no recibe observaciones", () => { expect(revisarCv(base, HOY)).toEqual([]); });

    test("señala logros sin cifras, frases débiles y años sueltos que no son cifras", () => {
        const e = { ...base.experience[0]!, achievements: ["Responsable de la mantención del sitio", "Lancé el portal en 2023"], description: "Portal con HTML5." };
        const r = revisarCv({ ...base, experience: [e] }, HOY);
        expect(r.map((x) => x.id)).toEqual(expect.arrayContaining(["e0-cifras", "e0-debil0"]));
        expect(r.find((x) => x.id === "e0-debil0")!.cita).toBe("Responsable de la mantención del sitio");
        expect(r.find((x) => x.id === "e0-debil1")).toBeUndefined();
    });

    test("lo importante va primero", () => {
        const r = revisarCv({ ...base, personalInfo: { ...base.personalInfo, email: "", phone: "" } }, HOY);
        expect(r[0]).toMatchObject({ id: "correo", grave: true });
        expect(r.at(-1)).toMatchObject({ id: "telefono", grave: false });
    });

    test("fechas: sin término, al revés y vacíos entre trabajos", () => {
        const t = (company: string, startDate: string, endDate: string | null, current = false) => ({ ...base.experience[0]!, company, startDate, endDate, current });
        expect(ids({ ...base, experience: [t("A", "2020-01", null)] })).toContain("e0-fin");
        expect(ids({ ...base, experience: [t("A", "2022-05", "2021-01")] })).toContain("e0-orden");
        const huecos = revisarCv({ ...base, experience: [t("B", "2023-01", null, true), t("A", "2020-01", "2021-12")] }, HOY).filter((x) => x.id.startsWith("hueco"));
        expect(huecos).toHaveLength(1);
        expect(huecos[0]!.que).toContain("12 meses");
        // Un trabajo largo que cubre el vacío: no hay hueco.
        expect(ids({ ...base, experience: [t("C", "2019-01", null, true), t("A", "2020-01", "2021-12"), t("B", "2023-01", null, true)] }).filter((x) => x.startsWith("hueco"))).toEqual([]);
    });

    test("habilidades sin respaldo y usadas sin declarar", () => {
        const r = revisarCv({ ...base, skills: [{ category: "Web", items: ["TypeScript", "Next.js", "Kubernetes", "Rust", "Terraform"] }] }, HOY);
        expect(r.find((x) => x.id === "sin-respaldo")!.cita).toContain("Kubernetes");
        expect(r.find((x) => x.id === "sin-declarar")!.cita).toBe("PostgreSQL");
    });
});

test.describe("Importar una oferta por su enlace", () => {
    const pagina = (extra: Record<string, unknown>, cuerpo = "") => `<html><head><title>x</title><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "JobPosting", title: "Desarrollador Full Stack", hiringOrganization: { name: "Acme SpA" }, datePosted: "2026-12-10", jobLocation: { address: { addressLocality: "Santiago", addressCountry: "CL" } }, ...extra })}</script></head><body><nav>Inicio</nav><h1>Desarrollador</h1>${cuerpo}</body></html>`;

    test("conserva las viñetas, así cada requisito se lee por separado", () => {
        const r = parseHtml(pagina({ description: "<p>Requisitos:</p><ul><li>3 años con React</li><li>SQL avanzado</li></ul><p>Deseable:</p><ul><li>Docker</li></ul>" }), "LINKEDIN");
        expect(r.description).toBe("Requisitos:\n• 3 años con React\n• SQL avanzado\n\nDeseable:\n• Docker");
        expect(leerExigencias(r.description).map((x) => x.tipo)).toEqual(["excluyente", "excluyente", "deseable"]);
        expect(r).toMatchObject({ title: "Desarrollador Full Stack", company: "Acme SpA", country: "CL", location: "Santiago" });
        expect(r.postedAt?.toISOString().slice(0, 10)).toBe("2026-12-10");
    });

    test("lee el HTML que viene escapado dentro del JSON-LD", () => {
        const r = parseHtml(pagina({ description: "&lt;p&gt;Buscamos a alguien con ganas de construir&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Python&lt;/li&gt;&lt;/ul&gt;" }), "INDEED");
        expect(r.description).toBe("Buscamos a alguien con ganas de construir\n• Python");
    });

    test("toma el sueldo publicado o el que dice el texto", () => {
        const d = "Buscamos una persona para el equipo de plataforma de la empresa.";
        expect(parseHtml(pagina({ description: d, baseSalary: { currency: "CLP", value: { minValue: 1_500_000, maxValue: 2_000_000, unitText: "MONTH" } } }), "LABORUM").salary).toEqual({ min: 1_500_000, max: 2_000_000, moneda: "CLP", periodo: "MES", liquido: false });
        expect(parseHtml(pagina({ description: `${d} Renta líquida: $1.800.000.` }), "LABORUM").salary).toMatchObject({ min: 1_800_000, moneda: "CLP", liquido: true });
        expect(parseHtml(pagina({ description: d, baseSalary: { currency: "CLP", value: { minValue: 0, maxValue: 0 } } }), "LABORUM").salary).toBeNull();
    });

    test("si la modalidad solo está en la descripción, la encuentra", () => {
        expect(parseHtml(pagina({ description: "Trabajo 100% remoto para el equipo de datos de la empresa." }), "LABORUM").workMode).toBe("REMOTE");
    });

    test("sin datos estructurados usa la página y deja fuera el menú", () => {
        const r = parseHtml("<html><body><header>Menú del sitio</header><main><h1>Analista de datos</h1><ul><li>Manejo de SQL y Power BI</li><li>Dos años de experiencia</li></ul></main></body></html>", "BNE");
        expect(r.title).toBe("Analista de datos");
        expect(r.description).toContain("• Manejo de SQL y Power BI\n• Dos años");
        expect(r.description).not.toContain("Menú");
    });

    test("cuenta postulantes solo cuando la página da el número", () => {
        expect(leerPostulantes("Over 200 applicants")).toBe(200);
        expect(leerPostulantes("Más de 1.200 solicitudes")).toBe(1200);
        expect(leerPostulantes("Be among the first 25 applicants")).toBeNull();
        expect(leerPostulantes("Sé de los primeros 25 solicitantes")).toBeNull();
        expect(leerPostulantes(null)).toBeNull();
    });

    test("no abre direcciones de afuera de los portales ni de la red interna", () => {
        for (const u of ["https://10.0.0.1/x", "https://localhost/x", "https://linkedin.com.evil.cl/jobs", "https://evil.cl/?u=linkedin.com", "ftp://linkedin.com/x", "https://linkedin.com:8443/x"]) expect(validateVacancyUrl(u).valid, u).toBe(false);
        expect(validateVacancyUrl("https://cl.linkedin.com/jobs/view/123456789").valid).toBe(true);
    });
});

test.describe("Fechas del seguimiento", () => {
    test("dice hoy, mañana o el día, en hora de Chile", () => {
        expect(cuandoEs("2026-12-21T18:30:00Z", HOY)).toMatchObject({ texto: "hoy a las 15:30", pasada: false, dias: 0 });
        expect(cuandoEs("2026-12-22T12:05:00Z", HOY).texto).toBe("mañana a las 9:05");
        // Las 02:00 UTC del 23 todavía son el 22 en Chile.
        expect(cuandoEs("2026-12-23T02:00:00Z", HOY).texto).toBe("mañana a las 23:00");
        expect(cuandoEs("2026-12-24T14:00:00Z", HOY).texto).toBe("el jueves 24 de diciembre a las 11:00");
        expect(cuandoEs("2026-12-20T14:00:00Z", HOY)).toMatchObject({ texto: "era ayer a las 11:00", pasada: true });
    });
    test("cuánto crece la fila y cuándo insistir", () => {
        expect(crecimiento([{ count: 20, at: "2026-12-10T12:00:00Z" }, { count: 34, at: "2026-12-15T12:00:00Z" }])).toBe("14 más en 5 días");
        expect(crecimiento([{ count: 20, at: "2026-12-10T12:00:00Z" }])).toBeNull();
        expect(convieneInsistir("CV_SENT", "2026-12-10T12:00:00-03:00", HOY.getTime())).toBe(true);
        expect(convieneInsistir("PENDING", "2026-11-10T12:00:00-03:00", HOY.getTime())).toBe(false);
    });
});
