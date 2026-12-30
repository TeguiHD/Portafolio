/** Pone en palabras lo que se supo. Nunca dice de quién es ni si es una estafa: dice qué se miró y qué falta por mirar. */
import type { FichaDominio } from "./dominio.server";
import { comparaConocidos, esCorreoLibre } from "./conocidos";
import type { Numero } from "./numero";

export interface Dicho { titulo: string; lineas: string[]; /** Para que lo vea quien visita. */ enlace?: { texto: string; url: string }; nota?: string }
const PAIS = new Intl.DisplayNames("es-CL", { type: "region" }), DIA = new Intl.DateTimeFormat("es-CL", { dateStyle: "long", timeZone: "UTC" });
const NORMA = { texto: "Leer la norma en la Biblioteca del Congreso", url: "https://www.bcn.cl/leychile/navegar?idNorma=231185" };
const DUDA = "Ante la duda no respondas: busca tú el teléfono o el sitio oficial.";

export function diceNumero(n: Numero): Dicho {
    const falso = "El número que ves en la pantalla se puede falsificar: que calce no prueba quién llama.";
    if (n.bloque === "extranjero") return { titulo: n.titulo || `Un número de ${PAIS.of(n.pais!) ?? n.pais}`, lineas: [n.detalle].filter(Boolean), nota: `${falso} Si no esperas una llamada de ahí, no la devuelvas: te la pueden cobrar cara.` };
    if (n.bloque === "celular" || n.bloque === "zona" || n.bloque === "ip") return { titulo: n.titulo, lineas: [n.detalle, "Si es una grabación o publicidad masiva, tendría que llegar de un 600 o un 809. Se salvan la cobranza, las encuestas y los códigos que tú pediste."], enlace: NORMA, nota: falso };
    if (n.bloque === "corto" || n.bloque === "raro") return { titulo: n.titulo, lineas: [n.detalle], nota: falso };
    return { titulo: n.titulo, lineas: [n.detalle], enlace: NORMA, nota: falso };
}
/** Días enteros desde una fecha AAAA-MM-DD. */
export const diasDesde = (f: string, hoy: number): number => Math.max(0, Math.floor((hoy - Date.parse(`${f}T00:00:00Z`)) / 86_400_000));
export const hace = (d: number): string => (d === 0 ? "hoy" : d === 1 ? "ayer" : d < 60 ? `hace ${d} días` : d < 730 ? `hace ${Math.floor(d / 30.44)} meses` : `hace ${Math.floor(d / 365.25)} años`);

export function diceDominio({ host, dominio, ficha, correo, hoy }: { host: string; dominio: string; ficha: FichaDominio | null; correo: boolean; hoy: number }): Dicho {
    const p = comparaConocidos(host), lineas: string[] = [], libre = correo && esCorreoLibre(host), dias = ficha?.desde ? diasDesde(ficha.desde, hoy) : null;
    if (ficha?.existe === false) return { titulo: `${dominio} no está en uso`, lineas: [correo ? "Ningún correo pudo salir de ahí: el remitente es inventado." : "No funciona en internet. Revisa si lo copiaste entero."], nota: DUDA };
    const titulo = p?.t === "es" ? `Es ${p.de}, el verdadero` : p?.t === "lleva" ? `Lleva el nombre de ${p.de}, pero es otro` : p?.t === "casi" ? `Se escribe casi igual que ${p.de}, pero es otro` : libre ? `Una cuenta gratis de ${host}` : dias !== null && dias < 120 ? `Un dominio nuevo, inscrito ${hace(dias)}` : ficha?.existe ? `${dominio} existe` : dominio;
    if (p?.t === "lleva" || p?.t === "casi") lineas.push(`Su dominio es ${dominio}. Lo que vale es lo que va justo antes de la primera barra (/), no lo que se lee al principio.`);
    if (p?.t === "es" && correo) lineas.push("Eso no prueba que lo hayan mandado ellos: el remitente de un correo se puede falsificar.");
    if (libre) lineas.push("Cualquiera puede abrir una con el nombre que quiera, también con el de una empresa.");
    if (!libre && ficha?.desde && dias !== null) lineas.push(`Se inscribió el ${DIA.format(new Date(`${ficha.desde}T00:00:00Z`))}${dias < 120 && titulo.startsWith("Un dominio") ? "" : `, ${hace(dias)}`}.`);
    if (correo && ficha?.recibe === false) lineas.push("No puede recibir correo: si respondes, no le llega a nadie."); else if (correo && !libre && ficha?.recibe) lineas.push("Puede recibir correo.");
    if (!ficha) lineas.push("No se pudo consultar desde cuándo existe.");
    const enlace = !libre && dominio.endsWith(".cl") ? { texto: "Ver en NIC Chile de quién es y desde cuándo", url: `https://www.nic.cl/registry/Whois.do?d=${encodeURIComponent(dominio)}` } : undefined;
    return { titulo, lineas, enlace, nota: p?.t === "es" && !correo ? undefined : DUDA };
}
export function diceBilletera(red: string, esta: boolean, fecha: string): Dicho {
    const dia = DIA.format(new Date(`${fecha}T00:00:00Z`));
    return { titulo: esta ? "Está en la lista de sanciones de Estados Unidos" : "No está en la lista de sanciones de Estados Unidos", lineas: [`Es una dirección de ${red}.`, esta ? "Mandarle dinero puede ser ilegal en ese país, y los servicios de cambio suelen bloquearlo." : "Eso no la hace confiable: la mayoría de las billeteras usadas para engañar no está en ninguna lista.", `Se comparó con la lista del ${dia}.`], enlace: { texto: "Buscarla en la lista oficial", url: "https://sanctionssearch.ofac.treas.gov/" }, nota: "Un pago con criptomonedas no se puede deshacer." };
}
