import { parecidos, partirDominio } from "../dominio-parecidos";

/** Sitios que en Chile suelen usarse de disfraz: bancos, servicios públicos, encomiendas, cuentas. Todos inscritos a nombre de su dueño, comprobado el 30-12-2026. */
export const CONOCIDOS = "bancoestado.cl bancochile.cl santander.cl bci.cl itau.cl scotiabankchile.cl bancofalabella.cl bancoripley.cl bice.cl consorcio.cl coopeuch.cl tenpo.cl mercadopago.cl mercadolibre.cl transbank.cl webpay.cl flow.cl sii.cl gob.cl chileatiende.cl registrocivil.cl tgr.cl fonasa.cl correos.cl starken.cl chilexpress.cl bluex.cl ripley.cl paris.cl lider.cl jumbo.cl sodimac.cl entel.cl movistar.cl wom.cl clarochile.cl cge.cl aguasandinas.cl metrogas.cl afphabitat.cl provida.cl afpcapital.cl cuprum.cl afpmodelo.cl planvital.cl poderjudicial.cl pjud.cl carabineros.cl unired.cl esval.cl essbio.cl latam.cl cmfchile.cl bancointernacional.cl hites.cl lapolar.cl unimarc.cl cruzblanca.cl colmena.cl banmedica.cl consalud.cl falabella.com servipag.com sencillito.com khipu.com vtr.com netflix.com paypal.com microsoft.com apple.com google.com whatsapp.com facebook.com instagram.com amazon.com dhl.com fedex.com latamairlines.com skyairline.com somosmach.com spotify.com binance.com".split(" ");
/** Palabras corrientes: que un nombre las lleve no dice nada. Solo cuentan letra por letra. */
const CORRIENTES = new Set(["flow", "easy", "consorcio", "paris", "lider", "jumbo", "correos", "apple", "gob", "latam", "colmena", "capital", "hites", "santander"]);
const CORREOS_LIBRES = new Set("gmail.com googlemail.com hotmail.com hotmail.cl hotmail.es outlook.com outlook.cl outlook.es live.com live.cl msn.com yahoo.com yahoo.es yahoo.cl icloud.com me.com proton.me protonmail.com gmx.com aol.com mail.com zoho.com yandex.com tutanota.com vtr.net".split(" "));
export const esCorreoLibre = (dominio: string): boolean => CORREOS_LIBRES.has(dominio);

export type Parecido = { t: "es"; de: string } | { t: "lleva"; de: string } | { t: "casi"; de: string; motivo: string };
let casi: Map<string, { de: string; motivo: string }> | null = null;
/** Si el dominio es uno conocido, lleva su nombre siendo otro, o se escribe casi igual. No dice si es falso: eso no se puede saber por el nombre. */
export function comparaConocidos(host: string): Parecido | null {
    const p = partirDominio(host); if (!p) return null;
    // `partirDominio` cuenta gob.cl como terminación: un servicio público es siempre algo.gob.cl.
    if (p.sufijo === "gob.cl" || host === "gob.cl") return { t: "es", de: "gob.cl" }; if (CONOCIDOS.includes(p.dominio)) return { t: "es", de: p.dominio };
    if (!casi) { casi = new Map(); for (const c of CONOCIDOS) for (const x of parecidos(c)) if (!CONOCIDOS.includes(x.dominio) && !casi.has(x.dominio)) casi.set(x.dominio, { de: c, motivo: x.motivo }); }
    const partes = host.toLowerCase().split(/[.-]/), junto = host.toLowerCase().replace(/-/g, "");
    // Primero los nombres largos: «bancofalabella» antes que «falabella».
    for (const c of [...CONOCIDOS].sort((a, b) => b.length - a.length)) {
        const n = c.slice(0, c.indexOf(".")); if (CORRIENTES.has(n)) { if (partes.includes(n) && host.includes(c + ".")) return { t: "lleva", de: c }; continue; }
        if (n.length >= 6 ? junto.includes(n) : partes.includes(n)) return { t: "lleva", de: c };
    }
    const k = casi.get(p.dominio); return k ? { t: "casi", ...k } : null;
}
