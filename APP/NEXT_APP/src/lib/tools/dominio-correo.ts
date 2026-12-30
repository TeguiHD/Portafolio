/** ¿Pueden mandar correos en tu nombre? Junta SPF, DMARC, DKIM y DNSSEC en una respuesta. Lógica pura; `null` es «no se pudo leer», nunca «no tiene». */
export interface DatosDominio {
    dominio: string;
    recibeCorreo: boolean | null;
    spf: { hay: boolean; cierre: string | null; multiple: boolean } | null;
    dmarc: { hay: boolean; politica: string | null; multiple?: boolean } | null;
    /** Nombres de llave hallados. Solo se encuentran probando los más usados: una lista vacía no prueba que falte. */
    dkim: string[] | null;
    dnssec: boolean | null;
}
export type EstadoFila = "bien" | "a medias" | "falta" | "no hallada" | "sin datos";
export interface FilaCorreo { id: "dmarc" | "spf" | "dkim" | "dnssec"; nombre: string; estado: EstadoFila; texto: string }
export interface LineaDns { nombre: string; valor: string; nota: string }
export interface ResumenCorreo { respuesta: "protegido" | "a medias" | "abierto" | "no se sabe"; filas: FilaCorreo[]; lineas: LineaDns[] }

const SIN = "No se pudo leer ahora. Prueba de nuevo en un rato.";

export function resumirCorreo(d: DatosDominio): ResumenCorreo {
    const p = d.dmarc?.politica?.toLowerCase() ?? null, frena = p === "reject" || p === "quarantine";
    const varios = "Tiene más de uno, y así no vale ninguno: hay que dejar uno solo.";
    const dmarc: FilaCorreo = { id: "dmarc", nombre: "Qué hacer con los correos falsos (DMARC)", ...(!d.dmarc ? { estado: "sin datos", texto: SIN }
        : !d.dmarc.hay ? { estado: "falta", texto: "No tiene. Quien reciba un correo falso con tu nombre no sabe que debe desconfiar." }
            : d.dmarc.multiple ? { estado: "a medias", texto: varios }
            : frena ? { estado: "bien", texto: p === "reject" ? "Pide rechazar los correos falsos." : "Pide mandar a spam los correos falsos." }
                : { estado: "a medias", texto: "Solo observa: los correos falsos llegan igual." }) } as FilaCorreo;
    const spf: FilaCorreo = { id: "spf", nombre: "Quién puede enviar por ti (SPF)", ...(!d.spf ? { estado: "sin datos", texto: SIN }
        : !d.spf.hay ? { estado: "falta", texto: "No tiene. Falta la lista de servidores que pueden enviar en tu nombre." }
            : d.spf.multiple ? { estado: "a medias", texto: varios }
                : /^[-~]all$/.test(d.spf.cierre ?? "") ? { estado: "bien", texto: "Tiene la lista y la cierra." }
                    : { estado: "a medias", texto: "Tiene la lista, pero no la cierra: cualquiera puede enviar." }) } as FilaCorreo;
    const dkim: FilaCorreo = { id: "dkim", nombre: "Firma de tus correos (DKIM)", ...(!d.dkim ? { estado: "sin datos", texto: SIN }
        : d.dkim.length ? { estado: "bien", texto: "Se halló una llave publicada." }
            : { estado: "no hallada", texto: "No la hallé con los nombres más usados. Puede tener otro: tu proveedor de correo lo sabe." }) } as FilaCorreo;
    const dnssec: FilaCorreo = { id: "dnssec", nombre: "Respuestas firmadas del dominio (DNSSEC)", ...(d.dnssec === null ? { estado: "sin datos", texto: SIN }
        : d.dnssec ? { estado: "bien", texto: "Activo: nadie puede cambiar en el camino a dónde lleva tu dominio." }
            : { estado: "falta", texto: "No está activo. Se pide a quien administra el dominio." }) } as FilaCorreo;

    const lineas: LineaDns[] = [], sinCorreo = d.recibeCorreo === false && d.spf?.hay === false;
    if (sinCorreo) lineas.push({ nombre: d.dominio, valor: "v=spf1 -all", nota: "Solo si este dominio no envía ningún correo." });
    if (d.dmarc?.hay === false) lineas.push(sinCorreo
        ? { nombre: `_dmarc.${d.dominio}`, valor: "v=DMARC1; p=reject", nota: "Solo si este dominio no envía ningún correo." }
        : { nombre: `_dmarc.${d.dominio}`, valor: `v=DMARC1; p=none; rua=mailto:postmaster@${d.dominio}`, nota: "Para partir sin riesgo: no frena nada y te llegan los informes. Pon un correo tuyo que exista." });
    return { respuesta: !d.dmarc ? "no se sabe" : !d.dmarc.hay || d.dmarc.multiple ? "abierto" : frena ? "protegido" : "a medias", filas: [dmarc, spf, dkim, dnssec], lineas };
}
