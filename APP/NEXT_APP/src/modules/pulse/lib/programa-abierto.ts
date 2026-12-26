/**
 * El radar para cualquier programa, no solo los de la lista: qué fallas suyas se usan en ataques (CISA), cuáles graves se
 * publicaron en el último año (base europea EUVD, con la probabilidad EPSS de FIRST) y qué versiones siguen recibiendo parches
 * (endoflife.date). Aquí se junta y se ordena; las peticiones las hace radar-service.ts. Sin dependencias: lo usan las pruebas.
 */
import { diasEntre, quePermite, type EntradaKev } from "@/modules/pulse/lib/programas";

/** Una entrada del catálogo de CISA, ya limpia. */
export interface Kev { cve: string; marca: string; producto: string; que?: string; fecha: string; ransomware: boolean }
export interface Version { version: string; fin: string | null; vigente: boolean; ultima?: string; del?: string }
/** Un producto de endoflife.date, con la marca y el producto de su CPE cuando los trae. */
export interface Producto { id: string; nombre: string; alias: string[]; marca?: string; producto?: string; sitio?: string; versiones: Version[] }
/** Lo que se sugiere al escribir. `c` es la clave con que se pide la ficha. */
export interface Sugerencia { c: string; n: string }
export interface Grave { cve: string; producto: string; versiones?: string; puntaje: number; /** Probabilidad de que la usen en 30 días, en %. */ epss: number; fecha: string; que?: string; enUso?: true; /** De un programa que solo se llama parecido. */ parecida?: true }
export interface Ficha {
    clave: string; nombre: string; al: string;
    uso: { total: number; ultimas: { cve: string; producto: string; fecha: string; que?: string; ransomware?: true }[] };
    graves: { total: number; lista: Grave[] };
    /** Solo si no hay nada suyo: fallas de programas con un nombre parecido. */
    parecidas: Grave[];
    versiones: Version[]; sitio?: string;
    /** Las fuentes que no contestaron: se dice, para que un silencio no parezca una buena noticia. */
    faltan: string[];
}
/** Con qué se reconoce el programa en cada fuente. */
export interface Objetivo { clave: string; nombre: string; buscar: string; marca?: string; producto?: string; deLista?: Producto }

const ISO = /^\d{4}-\d{2}-\d{2}$/, CVE = /^CVE-\d{4}-\d{4,}$/;
export const LARGO_BUSQUEDA = { min: 2, max: 60 };

/** Minúsculas, sin tildes ni signos: «7‑Zip», «7zip» y «7 zip» no siempre se escriben igual en cada fuente. */
export const normal = (t: string): string => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}+#.]+/gu, " ").trim();
const junto = (t: string): string => normal(t).replace(/[ .]/g, "");
/** ¿`texto` es `q`, o empieza con `q` como palabra completa? */
const parte = (texto: string, q: string): boolean => { const a = normal(texto), b = normal(q); return b.length > 1 && (a === b || a.startsWith(`${b} `) || junto(texto) === junto(q)); };
const igual = (a: string, b: string): boolean => junto(a).length > 1 && junto(a) === junto(b);
/** «Microsoft Exchange Server» de Microsoft es «Exchange Server»: cada fuente lo escribe a su manera. */
const sinMarca = (producto: string, marca: string): string => { const m = normal(marca).split(" ")[0] ?? "", p = normal(producto); return m && p.startsWith(`${m} `) ? p.slice(m.length + 1) : p; };

/** Lo que alguien escribe: solo letras, números y los signos que llevan los nombres de programas. Null si no sirve para buscar. */
export function limpiarBusqueda(t: string): string | null {
    const s = t.normalize("NFC").replace(/[^\p{L}\p{N} .+#&'/_-]/gu, " ").replace(/\s+/g, " ").trim();
    return s.length >= LARGO_BUSQUEDA.min && s.length <= LARGO_BUSQUEDA.max && /[\p{L}\p{N}]/u.test(s) ? s : null;
}

export function leerKev(lista: EntradaKev[]): Kev[] {
    return lista.flatMap((x): Kev[] => {
        if (!CVE.test(x.cveID ?? "") || !ISO.test(x.dateAdded ?? "")) return [];
        const que = quePermite(x.vulnerabilityName ?? "");
        return [{ cve: x.cveID!, marca: (x.vendorProject ?? "").trim().slice(0, 60), producto: (x.product ?? "").trim().slice(0, 80), ...(que ? { que } : {}), fecha: x.dateAdded!, ransomware: (x.knownRansomwareCampaignUse ?? "").toLowerCase() === "known" }];
    });
}

export interface ProductoCrudo { name?: string; label?: string; aliases?: string[]; identifiers?: { type?: string; id?: string }[]; links?: { html?: string }; releases?: { name?: string; label?: string; eolFrom?: string | null; isEol?: boolean; isMaintained?: boolean; latest?: { name?: string; date?: string } | null }[] }
export function leerProductos(lista: ProductoCrudo[]): Producto[] {
    return lista.flatMap((p): Producto[] => {
        if (!p.name || !/^[a-z0-9][a-z0-9.+_-]{0,60}$/.test(p.name) || !p.label) return [];
        const cpe = p.identifiers?.find((i) => i.type === "cpe")?.id?.split(":");
        const versiones = (p.releases ?? []).flatMap((r): Version[] => {
            if (!r.name) return [];
            const fin = ISO.test(r.eolFrom ?? "") ? r.eolFrom! : null;
            return [{ version: String(r.label ?? r.name).slice(0, 40), fin, vigente: r.isMaintained ?? !r.isEol, ...(r.latest?.name ? { ultima: String(r.latest.name).slice(0, 40) } : {}), ...(ISO.test(r.latest?.date ?? "") ? { del: r.latest!.date! } : {}) }];
        });
        return [{ id: p.name, nombre: p.label.slice(0, 80), alias: (p.aliases ?? []).slice(0, 6), ...(cpe?.[3] && cpe[4] ? { marca: cpe[3].replace(/[\\_]/g, " "), producto: cpe[4].replace(/[\\_]/g, " ") } : {}), sitio: `https://endoflife.date/${p.name}`, versiones: versiones.slice(0, 40) }];
    });
}

const nombreKev = (k: Kev): string => (normal(k.producto).startsWith(normal(k.marca)) ? k.producto : `${k.marca} ${k.producto}`);
const claveKev = (k: Kev): string => `k:${normal(k.marca)}|${normal(k.producto)}`;

/** Todos los nombres que se sugieren: los de endoflife.date y los del catálogo de CISA que no estén ya. */
export function armarIndice(kev: Kev[], productos: Producto[]): Sugerencia[] {
    const salida = productos.map((p) => ({ c: `p:${p.id}`, n: p.nombre })), vistos = new Set(productos.flatMap((p) => [junto(p.nombre), ...p.alias.map(junto)]));
    for (const k of kev) {
        const n = nombreKev(k), j = junto(n);
        if (vistos.has(j) || vistos.has(junto(k.producto)) || /^multiple products?$/i.test(k.producto)) continue;
        vistos.add(j); salida.push({ c: claveKev(k), n });
    }
    return salida.sort((a, b) => a.n.localeCompare(b.n, "es"));
}

/** Lo que calza con lo escrito: primero lo que empieza igual, después lo que lo lleva en otra palabra. */
export function sugerir(indice: Sugerencia[], texto: string, maximo = 8): Sugerencia[] {
    const q = normal(texto), qj = junto(texto); if (q.length < 1) return [];
    const peso = (n: string) => { const a = normal(n); return a === q ? 0 : a.startsWith(q) || junto(n).startsWith(qj) ? 1 : a.includes(` ${q}`) ? 2 : -1; };
    return indice.map((s) => ({ s, p: peso(s.n) })).filter((x) => x.p >= 0).sort((a, b) => a.p - b.p || a.s.n.length - b.s.n.length).slice(0, maximo).map((x) => x.s);
}

/** De una clave o un texto escrito a lo que hay que buscar en cada fuente. Null si la clave no existe. */
export function objetivoDe({ id, q }: { id?: string | null; q?: string | null }, kev: Kev[], productos: Producto[]): Objetivo | null {
    if (id?.startsWith("p:")) {
        const p = productos.find((x) => x.id === id.slice(2)); if (!p) return null;
        return { clave: id, nombre: p.nombre, buscar: p.producto ?? p.nombre, marca: p.marca, producto: p.producto ?? p.nombre, deLista: p };
    }
    if (id?.startsWith("k:")) {
        const k = kev.find((x) => claveKev(x) === id); if (!k) return null;
        return { clave: id, nombre: nombreKev(k), buscar: k.producto, marca: k.marca, producto: k.producto };
    }
    const texto = limpiarBusqueda(q ?? ""); if (!texto) return null;
    const p = productos.find((x) => junto(x.nombre) === junto(texto) || x.alias.some((a) => junto(a) === junto(texto)));
    return p ? objetivoDe({ id: `p:${p.id}` }, kev, productos) : { clave: `q:${normal(texto)}`, nombre: texto, buscar: texto };
}

/**
 * Qué tan de ese programa es una falla. Con marca conocida deben calzar marca y producto. Con un nombre suelto, «suya» es la que
 * lleva ese nombre exacto o la hace una empresa que se llama así; si solo empieza igual, es «parecida» y se dice aparte:
 * «obsidian-sync-mcp» no es Obsidian.
 */
export function calce(o: Objetivo, marca: string, producto: string): "suya" | "parecida" | null {
    const corto = sinMarca(producto, marca);
    if (o.marca && o.producto) {
        const deEsaMarca = parte(marca, o.marca) || parte(o.marca, marca), suyo = sinMarca(o.producto, o.marca);
        if (deEsaMarca && (parte(corto, suyo) || parte(corto, sinMarca(o.nombre, o.marca)))) return "suya";
        return igual(producto, o.nombre) ? "suya" : null;
    }
    if (igual(producto, o.buscar) || igual(corto, o.buscar) || igual(`${marca} ${producto}`, o.buscar) || parte(marca.replace(/\.(?:com|org|net|io|cl)$/i, ""), o.buscar)) return "suya";
    // El nombre completo con marca («microsoft exchange server») o seguido de su versión («Exchange Server 2019») también es el mismo programa.
    if (parte(corto, o.buscar) && (corto !== normal(producto) || /^\d/.test(corto.slice(normal(o.buscar).length).trim()))) return "suya";
    return parte(producto, o.buscar) ? "parecida" : null;
}

export interface EuvdCruda { items?: { id?: string; description?: string; datePublished?: string; baseScore?: number; epss?: number; aliases?: string; enisaIdProduct?: { product?: { name?: string; vendor?: { name?: string } }; product_version?: string }[]; enisaIdVendor?: { vendor?: { name?: string } }[] }[] }
/** «Full Client» no dice nada: si el producto no lleva el nombre buscado, va con quien lo hace. */
const nombreCon = (marca: string, producto: string, buscado: string): string => (normal(producto).includes(normal(buscado).split(" ")[0] ?? "") || !marca ? producto : `${marca} ${producto}`).slice(0, 90);
export function leerGraves(cruda: EuvdCruda, o: Objetivo, enUso: Set<string>): Grave[] {
    const vistas = new Set<string>();
    return (cruda.items ?? []).flatMap((x): Grave[] => {
        const con = (x.enisaIdProduct ?? []).map((p) => ({ ...p, marca: p.product?.vendor?.name ?? x.enisaIdVendor?.[0]?.vendor?.name ?? "" })).map((p) => ({ ...p, c: calce(o, p.marca, p.product?.name ?? "") }));
        const propias = con.filter((p) => p.c === "suya"), suyos = propias.length ? propias : con.filter((p) => p.c === "parecida");
        const cve = (x.aliases ?? "").split(/\s+/).find((a) => CVE.test(a)), t = Date.parse(x.datePublished ?? "");
        if (!suyos.length || !cve || vistas.has(cve) || !Number.isFinite(t) || !((x.baseScore ?? 0) >= 7)) return [];
        vistas.add(cve);
        const que = quePermite(x.description ?? ""), versiones = suyos.find((p) => p.product_version && !/^(?:n\/a|unspecified|0)$/i.test(p.product_version))?.product_version?.slice(0, 60);
        return [{ cve, producto: nombreCon(suyos[0]!.marca, suyos[0]!.product?.name ?? o.nombre, o.nombre), ...(propias.length ? {} : { parecida: true as const }), ...(versiones ? { versiones } : {}), puntaje: Math.min(10, x.baseScore!), epss: Math.min(100, Math.max(0, x.epss ?? 0)), fecha: new Date(t).toISOString().slice(0, 10), ...(que ? { que } : {}), ...(enUso.has(cve) ? { enUso: true as const } : {}) }];
    });
}
/** Primero lo que ya se usa y lo que más probablemente se use; a igual riesgo, lo más grave. */
export const ordenarGraves = (l: Grave[]): Grave[] => [...l].sort((a, b) => Number(b.enUso ?? false) - Number(a.enUso ?? false) || b.epss - a.epss || b.puntaje - a.puntaje);

/** Las versiones que importan: las que reciben parches y las que dejaron de recibirlos hace menos de dos años. */
export function versionesDe(p: Producto | undefined, hoy: string): Version[] {
    if (!p) return [];
    const vivas = p.versiones.filter((v) => v.vigente && !(v.fin && v.fin < hoy)).slice(0, 4);
    const idas = p.versiones.filter((v) => !vivas.includes(v) && v.fin && v.fin < hoy && diasEntre(v.fin, hoy) < 730).slice(0, 2);
    return [...vivas, ...idas];
}

export function armarFicha(o: Objetivo, kev: Kev[], todas: Grave[] | null, hoy: string): Ficha {
    const suyas = kev.filter((k) => calce(o, k.marca, k.producto) === "suya").sort((a, b) => b.fecha.localeCompare(a.fecha));
    const graves = (todas ?? []).filter((g) => !g.parecida), parecidas = graves.length || suyas.length ? [] : (todas ?? []).filter((g) => g.parecida);
    return {
        clave: o.clave, nombre: o.nombre, al: hoy,
        uso: { total: suyas.length, ultimas: suyas.slice(0, 8).map((k) => ({ cve: k.cve, producto: nombreKev(k), fecha: k.fecha, ...(k.que ? { que: k.que } : {}), ...(k.ransomware ? { ransomware: true as const } : {}) })) },
        graves: { total: graves.length, lista: graves.slice(0, 5) }, parecidas: parecidas.slice(0, 4),
        versiones: versionesDe(o.deLista, hoy), ...(o.deLista?.sitio ? { sitio: o.deLista.sitio } : {}),
        faltan: todas ? [] : ["la base europea de fallas"],
    };
}
