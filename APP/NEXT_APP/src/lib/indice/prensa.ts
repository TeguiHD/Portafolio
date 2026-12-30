/**
 * Las cifras del índice como las necesita un medio: por tipo de institución, por región y en frases listas para citar.
 * Igual que en textos.ts, ninguna cifra se escribe a mano.
 */
import { SITE_URL } from "@/lib/seo/metadata";
import { CATEGORIAS, RUTA, categoriaPorId, medidos, mediana, nombreEdicion, notaSitio, pct, recordar, type Edicion, type Sitio, type SitioMedido } from "./calculos";

export interface Cuenta { si: number; de: number }
export interface FilaPrensa { id: string; nombre: string; medidos: number; nota: number | null; /** Sin protección contra la suplantación, de los que tienen dominio propio. */ correo: Cuenta; /** Con rastreadores de terceros en la portada. */ rastreo: Cuenta }

const sinDmarc = (m: SitioMedido[]): Cuenta => { const c = m.filter((s) => s.dim?.correo); return { si: c.filter((s) => !s.dim!.correo!.c.dmarc).length, de: c.length }; };
const conRastreo = (m: SitioMedido[]): Cuenta => { const c = m.filter((s) => s.dim?.privacidad); return { si: c.filter((s) => Object.values(s.dim!.privacidad!.c).includes(false)).length, de: c.length }; };
const fila = (id: string, nombre: string, m: SitioMedido[]): FilaPrensa => ({ id, nombre, medidos: m.length, nota: mediana(m.map(notaSitio)), correo: sinDmarc(m), rastreo: conRastreo(m) });
const proporcion = (c: Cuenta) => (c.de ? c.si / c.de : 0);
const porCorreo = (a: FilaPrensa, b: FilaPrensa) => proporcion(b.correo) - proporcion(a.correo);

export const porTipo = /* @__PURE__ */ recordar((sitios: Sitio[]) => { const m = medidos(sitios); return CATEGORIAS.map((c) => fila(c.id, c.plural, m.filter((s) => s.categoria === c.id))).filter((f) => f.medidos).sort(porCorreo); });

/** Como se las nombra al hablar: el nombre legal completo no cabe en una tabla ni en un titular. */
const CORTAS: Record<string, string> = { "Libertador General Bernardo O'Higgins": "O'Higgins", "Aysén del General Carlos Ibáñez del Campo": "Aysén", "Magallanes y de la Antártica Chilena": "Magallanes", "Metropolitana de Santiago": "Metropolitana" };

/** Las 16 regiones. No entran las instituciones nacionales ni las que no tienen región en el catastro. */
export const porRegion = /* @__PURE__ */ recordar((sitios: Sitio[]) => {
    const grupos = Map.groupBy(medidos(sitios).filter((s) => s.region && s.region !== "Nacional"), (s) => s.region!);
    return [...grupos].map(([r, m]) => fila(r, CORTAS[r] ?? r, m)).sort(porCorreo);
});

export interface Titular { titular: string; base: string; explica: string; cita: string }
export const titulares = /* @__PURE__ */ recordar((edicion: Edicion): Titular[] => {
    const m = medidos(edicion.sitios), muni = sinDmarc(m.filter((s) => s.categoria === "municipalidad")), salud = sinDmarc(m.filter((s) => s.categoria === "salud")), rastreo = conRastreo(m);
    const portal = m.filter((s) => s.dim?.directorios && "portal" in s.dim.directorios.c), viejas = portal.filter((s) => !s.dim!.directorios!.c.portal).length;
    const con = (t: Omit<Titular, "cita">): Titular => ({ ...t, cita: `${t.titular} (${t.base}). Fuente: Índice de la Web Chilena, ${nombreEdicion(edicion.edicion)}, devnico.cl. ${SITE_URL}${RUTA}` });
    return [
        con({ titular: `El ${pct(muni.si, muni.de)} % de las municipalidades no protege su correo de la suplantación`, base: `${muni.si} de las ${muni.de} con dominio propio`,
            explica: "Su dominio no les pide a los demás servidores que aparten o rechacen los correos falsos enviados a su nombre (DMARC en «quarantine» o «reject»). Es un dato público del DNS." }),
        con({ titular: `En ${categoriaPorId("salud")!.plural.toLowerCase()}, el correo sin esa protección llega al ${pct(salud.si, salud.de)} %`, base: `${salud.si} de los ${salud.de} con dominio propio`,
            explica: "La misma revisión, en los sitios de la red pública de salud." }),
        con({ titular: `El ${pct(rastreo.si, rastreo.de)} % de los sitios de instituciones públicas y universidades avisa a terceros de tu visita antes de que aceptes nada`, base: `${rastreo.si} de los ${rastreo.de} sitios revisados`,
            explica: "Su portada carga servicios de publicidad, redes sociales, analítica o marketing de otras empresas apenas se abre." }),
        con({ titular: `${viejas} instituciones tienen una dirección equivocada en el Portal de Transparencia`, base: `${viejas} de las ${portal.length} con ficha revisada`,
            explica: "El sitio web que figura en su ficha ya no lleva al sitio de la institución." }),
    ];
});
