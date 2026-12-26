import { expect, test } from "@playwright/test";
import { direccion, leerPortal, POR_ENLACE, PORTALES, type Portal } from "@/lib/empleos/portales";
import { queBuscar } from "@/lib/empleos/que-buscar";

/** Los portales sin API: se lee su página o su RSS, y lo que no calza con la forma esperada se descarta. */
const aviso = (extra = {}) => { const d = { enlace: "https://www.chiletrabajos.cl/trabajo/desarrollador-python-3951527", titulo: "Desarrollador/a Python &amp; datos", empresa: "Mqo consulting spa,", ciudad: "Santiago", fecha: "18 de  Diciembre de 2026", texto: "Trabajo remoto. Sueldo líquido $1.200.000 mensual…", ...extra }; return `
<div class="job-item with-thumb no-hover "><h2 class="title overflow-hidden"> <a href="${d.enlace}" class="font-weight-bold">${d.titulo}</a></h2>
<h3 class="meta"> ${d.empresa} <a href="https://www.chiletrabajos.cl/ciudad/santiago.html">${d.ciudad}</a></h3><h3 class="meta"><a href='x'><i class="far fa-calendar"></i> ${d.fecha}</a></h3>
<p class="description" style="word-break: break-all;"> ${d.texto} <a href="x" class="ver-mas-btn">Ver más</a></p></div>`; };

test("Chiletrabajos: lee los avisos de la página de resultados", () => {
    const [o, ...resto] = leerPortal("CHILETRABAJOS", `<html>${aviso()}</html>`);
    expect(resto).toEqual([]);
    expect(o).toMatchObject({ externo: "3951527", titulo: "Desarrollador/a Python & datos", empresa: "Mqo consulting spa", ubicaciones: ["Santiago", "Chile"], modalidad: "REMOTE", publicada: "2026-12-18T15:00:00.000Z", resumida: true, empresaPais: "CL" });
    expect(o!.sueldo).toMatchObject({ min: 1_200_000, moneda: "CLP" });
});
test("Chiletrabajos: un enlace a otro sitio o un aviso a medias no entran", () => {
    for (const x of [{ enlace: "https://malo.example/trabajo/a-3951527" }, { enlace: "javascript:alert(1)" }, { enlace: "https://www.chiletrabajos.cl/trabajo/sin-numero" }, { titulo: "" }]) expect(leerPortal("CHILETRABAJOS", aviso(x))).toEqual([]);
    expect(leerPortal("CHILETRABAJOS", "<html>Sin resultados</html>")).toEqual([]);
    expect(leerPortal("CHILETRABAJOS", null)).toEqual([]);
    expect(leerPortal("CHILETRABAJOS", aviso({ titulo: "<img src=x onerror=alert(1)>Python" }))[0]!.titulo).toBe("Python");
});
test("We Work Remotely: separa empresa y cargo, y limpia el enlace y el HTML", () => {
    const rss = (t: string, l: string) => `<rss><item><title>${t}</title><region>Anywhere in the World</region><description>&lt;p&gt;We use &lt;b&gt;Python&lt;/b&gt; &amp;amp; Go&lt;/p&gt;&lt;script&gt;x()&lt;/script&gt;</description><pubDate>Mon, 21 Dec 2026 14:42:35 +0000</pubDate><link>${l}</link></item></rss>`;
    const [o] = leerPortal("WEWORKREMOTELY", rss("Acme &amp; Co: Senior Engineer", "https://weworkremotely.com/remote-jobs/acme-senior?utm_source=feed&amp;x=1"));
    expect(o).toMatchObject({ empresa: "Acme & Co", titulo: "Senior Engineer", enlace: "https://weworkremotely.com/remote-jobs/acme-senior", externo: "acme-senior", ubicaciones: ["Anywhere in the World"] });
    expect(o!.texto).toContain("We use Python & Go"); expect(o!.texto).not.toContain("<");
    expect(leerPortal("WEWORKREMOTELY", rss("Sin empresa", "https://weworkremotely.com/a"))).toEqual([]);
    expect(leerPortal("WEWORKREMOTELY", rss("A: b", "https://otro.example/a"))).toEqual([]);
});
test("Working Nomads: solo su dominio", () => {
    const x = { url: "https://www.workingnomads.com/job/go/2115893/", title: "Data Engineer", company_name: "lemon.io", description: "<p>Hola</p>", tags: "python,aws", location: "Europe, Latin America", pub_date: "2026-12-21T14:42:35-05:00" };
    expect(leerPortal("WORKINGNOMADS", [x, { ...x, url: "https://malo.example/job/go/1/" }])).toMatchObject([{ externo: "2115893", empresa: "lemon.io", ubicaciones: ["Europe", "Latin America"], publicada: "2026-12-21T19:42:35.000Z" }]);
});
test("todas las búsquedas van por https al sitio del portal, y lo escrito no cambia el destino", () => {
    const raro = "x&y=1#z/../@malo.example?";
    for (const p of Object.keys(PORTALES) as Portal[]) { const u = new URL(direccion(p, raro)); expect(u.protocol).toBe("https:"); expect(u.hostname.endsWith(PORTALES[p].sitio)).toBe(true); expect(u.hash).toBe(""); }
    for (const x of POR_ENLACE) { const u = new URL(x.busqueda(raro)); expect(u.protocol).toBe("https:"); expect(u.hostname).not.toContain("malo"); expect(u.hash).toBe(""); }
    expect(POR_ENLACE.find((x) => x.nombre === "Laborum")!.busqueda("Diseñador UX / UI")).toBe("https://www.laborum.cl/empleos-busqueda-disenador-ux-ui.html");
});
test("qué buscar sale del CV: el cargo y una tecnología de cada grupo", () => {
    expect(queBuscar({ titulo: "Desarrollador Full Stack | Ciberseguridad", habilidades: [{ items: ["TypeScript", "Python"] }, { items: ["PostgreSQL", "typescript"] }, { items: ["Trabajo en equipo con personas de otras áreas"] }] })).toEqual(["Desarrollador Full Stack", "Ciberseguridad", "TypeScript", "PostgreSQL", "Python"]);
    expect(queBuscar({ titulo: "", habilidades: [] })).toEqual([]);
});
