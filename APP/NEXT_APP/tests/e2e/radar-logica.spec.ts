import { expect, test } from "@playwright/test";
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
