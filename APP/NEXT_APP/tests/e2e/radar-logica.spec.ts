import { expect, test } from "@playwright/test";
import { armarFicha, armarIndice, calce, leerGraves, leerKev, leerProductos, limpiarBusqueda, objetivoDe, ordenarGraves, sugerir, type EuvdCruda } from "@/modules/pulse/lib/programa-abierto";
import { versionesEnSimple } from "@/modules/pulse/blog/FichaAbierta";
import { DE_ENTRADA, PROGRAMAS, armarRadar, programaPorId, quePermite, type EntradaKev } from "@/modules/pulse/lib/programas";

/** «¿Te afecta?»: qué falla le toca a cada programa y qué versiones se quedan sin soporte. */
const kev = (vendorProject: string, product: string, extra: Partial<EntradaKev> = {}): EntradaKev => ({ cveID: "CVE-2026-10001", vendorProject, product, vulnerabilityName: `${vendorProject} ${product} Code Injection Vulnerability`, dateAdded: "2026-12-10", dueDate: "2026-12-13", knownRansomwareCampaignUse: "Unknown", ...extra });
const HOY = "2026-12-23";
const toca = (marca: string, producto: string) => armarRadar([kev(marca, producto)], {}, HOY).fallas[0]?.programas ?? [];

test.describe("radar: ¿te afecta?", () => {
    test("cada falla va a los programas que corresponde", () => {
        expect(toca("Microsoft", "Windows")).toEqual(["windows", "windows-server"]);
        expect(toca("Microsoft", "Windows Server")).toEqual(["windows-server"]);
        expect(toca("Microsoft", "Exchange Server")).toEqual(["windows-server"]);
        expect(toca("Microsoft", "Office")).toEqual(["office"]);
        expect(toca("Google", "Chromium")).toEqual(["chrome"]);
        expect(toca("Google", "Pixel")).toEqual(["android"]);
        expect(toca("Apple", "Multiple Products")).toEqual(["apple"]);
        expect(toca("PHP Group", "PHP")).toEqual(["php"]);
        expect(toca("Vercel", "Next.js")).toEqual(["nextjs"]);
        expect(toca("Linux", "Kernel")).toEqual(["ubuntu", "debian"]);
        expect(toca("Broadcom", "VMware vCenter Server")).toEqual(["vmware"]);
        expect(toca("Apache", "HTTP Server")).toEqual(["apache"]);
        expect(toca("Apache", "Roller")).toEqual([]);
        expect(toca("Quantum", "CatDV")).toEqual([]);
    });
    test("deja fuera lo viejo, lo futuro y lo que viene mal escrito", () => {
        const r = armarRadar([kev("Apple", "macOS", { dateAdded: "2026-08-01" }), kev("Apple", "macOS", { dateAdded: "2027-02-01" }), kev("Apple", "macOS", { cveID: "javascript:1" }), kev("Apple", "macOS", { dateAdded: "ayer" }), {}], {}, HOY);
        expect(r.fallas).toEqual([]);
    });
    test("dice qué permite solo si se sabe, y marca el uso en secuestros de datos", () => {
        const [f] = armarRadar([kev("WordPress", "WordPress Core", { knownRansomwareCampaignUse: "Known" })], {}, HOY).fallas;
        expect(f).toEqual({ cve: "CVE-2026-10001", programas: ["wordpress"], producto: "WordPress Core", fecha: "2026-12-10", que: "permite ejecutar código ajeno en el equipo", ransomware: true });
        expect(quePermite("Drupal Core Missing Authorization Vulnerability")).toBe("permite hacer cosas sin tener permiso");
        expect(quePermite("Microsoft Exchange Improper Neutralization of Input During Web Page Generation")).toContain("código en una página");
        expect(quePermite("Algo Observable Discrepancy Vulnerability")).toBeUndefined();
    });
    test("lo más nuevo va primero", () => {
        const r = armarRadar([kev("Apple", "iOS", { cveID: "CVE-2026-20001", dateAdded: "2026-11-01" }), kev("Apple", "iOS", { cveID: "CVE-2026-20002", dateAdded: "2026-12-22" })], {}, HOY);
        expect(r.fallas.map((f) => f.cve)).toEqual(["CVE-2026-20002", "CVE-2026-20001"]);
    });
    test("avisa de las versiones que se acaban y a cuál pasar", () => {
        const php = [{ cycle: "8.6", eol: "2030-12-31" }, { cycle: "8.3", eol: "2027-12-31" }, { cycle: "8.2", eol: "2026-12-31" }, { cycle: "8.1", eol: "2025-12-31" }, { cycle: "5.6", eol: "2018-12-31" }];
        expect(armarRadar([], { php }, HOY).versiones).toEqual([{ programa: "php", version: "8.1", fin: "2025-12-31", sigue: "8.6" }, { programa: "php", version: "8.2", fin: "2026-12-31", sigue: "8.6" }]);
        expect(armarRadar([], { php: [{ cycle: "8.1", eol: "2025-12-31" }] }, HOY).versiones, "sin una versión viva no se recomienda nada").toEqual([]);
        expect(armarRadar([], { moodle: [{ cycle: "5.3", eol: false }, { cycle: "4.5", eol: true }] }, HOY).versiones, "sin fecha no se inventa").toEqual([]);
    });
    test("los programas no se repiten y todos dicen qué hacer", () => {
        expect(new Set(PROGRAMAS.map((p) => p.id)).size).toBe(PROGRAMAS.length);
        for (const p of PROGRAMAS) { expect(p.hacer.length, p.id).toBeGreaterThan(20); expect(p.sitio, p.id).toMatch(/^https:\/\//); }
        for (const id of DE_ENTRADA) expect(programaPorId(id), id).toBeTruthy();
    });
});

test.describe("radar: cualquier programa", () => {
    const productos = leerProductos([
        { name: "firefox", label: "Firefox", identifiers: [{ type: "cpe", id: "cpe:2.3:a:mozilla:firefox" }], releases: [
            { name: "162", label: "162", isMaintained: true, eolFrom: "2027-01-12", latest: { name: "162.0.2", date: "2026-12-21" } }, { name: "161", label: "161", isMaintained: false, isEol: true, eolFrom: "2026-12-08" }, { name: "90", label: "90", isMaintained: false, isEol: true, eolFrom: "2021-08-10" }] },
        { name: "msexchange", label: "Microsoft Exchange", aliases: ["exchange"], identifiers: [{ type: "cpe", id: "cpe:2.3:a:microsoft:exchange_server" }], releases: [] },
        { name: "../../etc", label: "Malo", releases: [] },
    ]);
    const lista = leerKev([kev("RARLAB", "WinRAR"), kev("Mozilla", "Firefox"), kev("Microsoft", "Exchange Server"), kev("Oracle", "Multiple Products")]);
    const euvd = (nombre: string, marca: string, extra = {}): NonNullable<EuvdCruda["items"]>[number] => ({ aliases: "GHSA-x\nCVE-2026-30001\n", baseScore: 9.8, epss: 1.61, datePublished: "Oct 12, 2026, 2:40:10 PM", description: "allows attackers to execute arbitrary code", enisaIdProduct: [{ product: { name: nombre, vendor: { name: marca } }, product_version: "8.0.0 <8.0.3" }], ...extra });
    const busca = (q: string) => objetivoDe({ q }, lista, productos)!;

    test("sugiere sin repetir y deja fuera lo que no es un programa", () => {
        const indice = armarIndice(lista, productos);
        expect(indice.map((s) => s.n)).toEqual(["Firefox", "Microsoft Exchange", "Microsoft Exchange Server", "RARLAB WinRAR"]);
        expect(sugerir(indice, "exch").map((s) => s.n)).toEqual(["Microsoft Exchange", "Microsoft Exchange Server"]);
        expect(sugerir(indice, "WINRAR")[0]?.n).toBe("RARLAB WinRAR");
        expect(sugerir(indice, "  ")).toEqual([]);
    });
    test("lo escrito nunca decide a dónde se conecta: solo quedan letras, números y signos de nombres", () => {
        expect(limpiarBusqueda("  7-Zip ")).toBe("7-Zip");
        expect(limpiarBusqueda("Notepad++")).toBe("Notepad++");
        expect(limpiarBusqueda("zoom&vendor=x?y=1\r\nHost: a")).toBe("zoom&vendor x y 1 Host a");
        expect(limpiarBusqueda("a")).toBeNull();
        expect(limpiarBusqueda("<<>>")).toBeNull();
        expect(limpiarBusqueda("x".repeat(61))).toBeNull();
        expect(objetivoDe({ id: "p:no-existe" }, lista, productos)).toBeNull();
        expect(objetivoDe({ id: "k:otra|cosa" }, lista, productos)).toBeNull();
        expect(productos.map((p) => p.id)).not.toContain("../../etc");
    });
    test("distingue el programa de los que solo se llaman parecido", () => {
        expect(calce(busca("Obsidian"), "smithery", "obsidian-sync-mcp")).toBe("parecida");
        expect(calce(busca("Obsidian"), "Obsidian", "Obsidian")).toBe("suya");
        expect(calce(busca("WhatsApp"), "acme", "WhatsApp for Dolibarr")).toBe("parecida");
        expect(calce(busca("Elementor"), "elementor.com", "Elementor Pro")).toBe("suya");
        expect(calce(busca("TeamViewer"), "TeamViewer", "Full Client v13.2")).toBe("suya");
        expect(calce(busca("Exchange Server"), "Microsoft", "Microsoft Exchange Server 2019 CU14")).toBe("suya");
        expect(calce(busca("Zoom"), "acme", "Video Conferencing with Zoom")).toBeNull();
        expect(calce(busca("Firefox"), "acme", "Firefox extension")).toBeNull();
        expect(calce(busca("exchange"), "Microsoft", "Microsoft Exchange Server Subscription Edition RTM")).toBe("suya");
    });
    test("arma la ficha: lo suyo primero y lo parecido solo si no hay nada suyo", () => {
        const o = busca("AnyDesk"), suya = leerGraves({ items: [euvd("AnyDesk", "AnyDesk"), euvd("AnyDesk", "AnyDesk"), euvd("AnyDesk", "AnyDesk", { baseScore: 4, aliases: "CVE-2026-30002" })] }, o, new Set());
        expect(suya).toEqual([{ cve: "CVE-2026-30001", producto: "AnyDesk", versiones: "8.0.0 <8.0.3", puntaje: 9.8, epss: 1.61, fecha: "2026-10-12", que: "permite ejecutar código ajeno en el equipo" }]);
        const mixta = [...suya, ...leerGraves({ items: [euvd("anydesk-helper", "x", { aliases: "CVE-2026-30003" })] }, o, new Set())];
        expect(armarFicha(o, lista, mixta, HOY).parecidas).toEqual([]);
        expect(armarFicha(o, lista, mixta, HOY).graves.total).toBe(1);
        expect(armarFicha(o, lista, mixta.slice(1), HOY)).toMatchObject({ graves: { total: 0 }, parecidas: [{ cve: "CVE-2026-30003", parecida: true }] });
        expect(armarFicha(o, lista, null, HOY).faltan).toHaveLength(1);
    });
    test("ordena por lo que ya se usa y lo más probable, y muestra las versiones que importan", () => {
        const g = (cve: string, epss: number, enUso?: true) => ({ cve, producto: "x", puntaje: 8, epss, fecha: HOY, ...(enUso ? { enUso } : {}) });
        expect(ordenarGraves([g("a", 1), g("b", 40), g("c", 0.1, true)]).map((x) => x.cve)).toEqual(["c", "b", "a"]);
        const f = armarFicha(busca("firefox"), lista, [], HOY);
        expect(f.versiones.map((v) => [v.version, v.vigente])).toEqual([["162", true], ["161", false]]);
        expect(f.uso.total).toBe(1);
    });
    test("dice las versiones en simple, o no las dice", () => {
        expect(versionesEnSimple("8.0.0 <8.0.3")).toBe("de la 8.0.0 a antes de la 8.0.3");
        expect(versionesEnSimple("0 ≤4.4.0")).toBe("hasta la 4.4.0");
        expect(versionesEnSimple("< 6.2.2")).toBe("antes de la 6.2.2");
        expect(versionesEnSimple("5.4.0")).toBe("versión 5.4.0");
        expect(versionesEnSimple("see references")).toBeUndefined();
    });
});
