/** Si una billetera está en la lista de sanciones de Estados Unidos. La lista se baja entera y se busca aquí: la dirección no viaja. */
export interface Lista { fecha: string; dirs: string[] }
/** Las de Ethereum (0x…) y las bech32 (bc1…, ltc1…) no distinguen mayúsculas; las demás, sí. */
const pareja = (d: string) => (/^(0x|bc1|ltc1)/i.test(d) ? d.toLowerCase() : d.replace(/^bitcoincash:/i, ""));
export const enLista = (dir: string, l: Lista): boolean => { const x = pareja(dir); return l.dirs.some((d) => pareja(d) === x); };
export async function traeLista(senal: AbortSignal): Promise<Lista> { const r = await fetch("/datos/billeteras-ofac.json", { signal: senal }); if (!r.ok) throw new Error(String(r.status)); return (await r.json()) as Lista; }
