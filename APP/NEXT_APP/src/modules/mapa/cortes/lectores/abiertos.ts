/** Fuentes oficiales con formato propio: cada una con su función corta. Todas dan `Corte`. */
import { causaInglesa, corte, extremos, pares, rasgos, recorre, unaParte, type Quien } from "../base";
import { deMs, enlace, iso, linea, lista, lugar, numero, objeto, texto, type Caja } from "../limpia";
import { json } from "../red";
import { dice, xml } from "../xml";
import type { Causa, Contexto, Estado, Lectura } from "../tipos";
export interface Local extends Quien { caja: Caja; enlace?: string }
type P = Record<string, unknown>;
const dibuja = (g: P, caja: Caja) => { const l = linea(pares(g), caja), sigue = unaParte(g) && (l?.length ?? 0) > 1; return { puntos: sigue ? l! : extremos(l), trazo: sigue }; };

/** Columbia Británica: Open511. */
export function leeOpen511(cuerpo: string, { ahora }: Contexto, q: Local): Lectura {
    const r = objeto(json(cuerpo)); if (!Array.isArray(r.events)) throw new Error("no es la lista que se esperaba");
    return recorre(r.events.map(objeto), null, x => {
        const id = texto(x.id, 80), vias = lista(x.roads).map(objeto), estados = vias.map(v => texto(v.state, 40)); if (!id || !vias.length) return "malo";
        const i = estados.indexOf("CLOSED"), j = i >= 0 ? i : estados.findIndex(s => s === "SOME_LANES_CLOSED" || s === "SINGLE_LANE_ALTERNATING"), avisado = iso(x.updated); if (texto(x.status, 20) !== "ACTIVE" || j < 0) return null;
        const tramos = lista(objeto(x.schedule).intervals).map(t => texto(t, 60).split("/")).map(([a, b]) => [iso(a, "UTC"), b ? iso(b, "UTC") : null] as const), vivo = tramos.find(([a, b]) => a !== null && a <= ahora && (b === null || b > ahora));
        if (tramos.length && !vivo) return null;
        const d = texto(x.description, 240), v = vias[j]!;
        return corte(q, { id, estado: i >= 0 ? "cortado" : "parcial", causa: causaInglesa(d) ?? causaInglesa(texto(x.event_type, 40)), via: texto(v.name, 60) || null, region: texto(objeto(lista(x.areas)[0]).name, 60) || null, detalle: d, desde: vivo?.[0] ?? iso(x.created), hasta: vivo?.[1] ?? null, avisado, porHoras: lista(objeto(x.schedule).recurring_schedules).length > 0, programado: texto(x.event_subtypes && lista(x.event_subtypes)[0], 40) === "PLANNED_EVENT", ...dibuja(objeto(x.geography), q.caja), enlace: enlace(x.url, ["open511.gov.bc.ca"]) });
    });
}

/** Finlandia: avisos de tránsito de Digitraffic. */
const FIN: Record<string, Estado> = { "Tie on suljettu liikenteeltä": "cortado", "Ajorata on suljettu liikenteeltä": "sentido", "Ajokaistoja suljettu liikenteeltä": "parcial", "Ajokaista suljettu liikenteeltä": "parcial", "Vuorotteleva yksisuuntainen liikenne": "parcial", "Lauttaliikenne on keskeytetty": "cortado" };
const FIN_CAUSA: readonly (readonly [RegExp, Causa])[] = [[/onnettomuus|kolari|ajoneuvo rikkoutunut/i, "choque"], [/puu(?:ta)? .*tiell|kaatun/i, "arbol"], [/tulva|vettä/i, "crecida"], [/sortuma|painuma/i, "socavon"], [/tulipalo/i, "incendio"], [/mielenosoitus/i, "manifestacion"], [/tietyö|korjaus|kunnossapito/i, "obra"], [/tapahtuma(?!paikalla)|ajonäytös|kilpailu/i, "evento"]];
export function leeDigitraffic(cuerpo: string, { ahora }: Contexto, q: Local): Lectura {
    const { raiz, xs } = rasgos(cuerpo);
    return recorre(xs, iso(raiz.dataUpdatedTime), ({ p, g }) => {
        const id = texto(p.situationId, 60), a = lista(p.announcements).map(objeto).find(x => /^fi$/i.test(texto(x.language, 4))) ?? objeto(lista(p.announcements)[0]); if (!id || !a.title) return "malo";
        const t = objeto(a.timeAndDuration), desde = iso(t.startTime), hasta = iso(t.endTime); if ((desde !== null && desde > ahora) || (hasta !== null && hasta <= ahora) || /ENDED|RETRACTED/.test(texto(p.trafficAnnouncementType, 60))) return null;
        const rasgo = lista(a.features).map(x => texto(objeto(x).name, 80)), e = (["cortado", "sentido", "parcial"] as const).find(s => rasgo.some(r => FIN[r] === s)); if (!e) return null;
        const pp = objeto(objeto(objeto(a.locationDetails).roadAddressLocation).primaryPoint), titulo = texto(a.title, 200), todo = [titulo, ...rasgo, texto(a.comment, 200)].join(" "), via = /^(?:(Tie \d+)|([^,.]{3,50}),)/.exec(titulo);
        return corte(q, { id, estado: e, causa: FIN_CAUSA.find(([r]) => r.test(todo))?.[1] ?? null, via: via?.[1] ?? via?.[2] ?? null, comuna: texto(pp.municipality, 60) || null, region: texto(pp.province, 60) || null, detalle: rasgo.join(". "), desde, hasta, avisado: iso(p.versionTime) ?? iso(p.releaseTime), ...dibuja(g, q.caja), enlace: q.enlace ?? null });
    });
}

/** Londres: la lista de interrupciones de TfL. Trae también obras que no cortan nada: solo pasan las que declaran cierre. */
export function leeTfl(cuerpo: string, { ahora }: Contexto, q: Local): Lectura {
    const r = json(cuerpo); if (!Array.isArray(r)) throw new Error("no es la lista que se esperaba");
    return recorre(r.map(objeto), null, x => {
        const id = texto(x.id, 60), desde = iso(x.startDateTime), hasta = iso(x.endDateTime); if (!id || typeof x.hasClosures !== "boolean") return "malo";
        // Antes del guion va el lugar, y en Londres hay calles que se llaman «Green Lanes»: el estado se lee solo de lo que sigue.
        const d = texto(x.comments, 240), i = d.lastIndexOf(" - "), t = `${i > 0 ? d.slice(i + 3) : d} ${texto(x.currentUpdate, 200)}`, unSentido = /\((?:north|south|east|west)bound\)|\((?:anti-?)?clockwise\)/i.test(d);
        const pistas = /\b(?:bus |cycle )?lanes?\b[^.]{0,30}\b(?:closed|closures?|blocked|restrictions?)|\bclosed? lanes?|\blane restrictions?|\bslip road\b[^.]{0,60}\bclos|\breduced to (?:one|two|three|\d) lanes?|temporary (?:traffic )?(?:signals|lights)|\bcontraflow\b/i.test(t);
        const cerrada = !pistas && /\b(?:road|bridge|tunnel|street|junction|carriageway)\b[^.]{0,25}\b(?:closed|closure|blocked)|\bfull(?:y)? clos|\bclosed (?:to (?:all )?traffic|in both|both)/i.test(t);
        if ((!x.hasClosures && !cerrada && !pistas) || (desde !== null && desde > ahora) || (hasta !== null && hasta <= ahora) || !/^active/i.test(texto(x.status, 40))) return null;
        const via = /^\s*(?:\[(\w+)\]\s*)?([^([]{3,50})/.exec(texto(x.location, 120)), causa = causaInglesa(`${texto(x.category, 40)} ${texto(x.subCategory, 60)}`);
        return corte(q, { id, estado: x.hasClosures || cerrada ? unSentido ? "sentido" : "cortado" : "parcial", causa, via: via ? [via[1], via[2]!.trim()].filter(Boolean).join(" ") : null, comuna: "Londres", detalle: d, desde, hasta, avisado: iso(x.lastModifiedTime) ?? iso(x.currentUpdateDateTime), ...dibuja(objeto(x.geography), q.caja), porHoras: lista(x.recurringSchedules).length > 0, enlace: q.enlace ?? null });
    });
}

/** Toronto: permisos para ocupar la calle. «currImpact: None» quiere decir que hoy no afecta, y la ciudad avisa que nadie lo comprobó en terreno. */
export function leeToronto(cuerpo: string, { ahora }: Contexto, q: Local): Lectura {
    const r = objeto(json(cuerpo)); if (!Array.isArray(r.Closure)) throw new Error("no es la lista que se esperaba");
    return recorre(r.Closure.map(objeto), null, x => {
        const id = texto(x.id, 60), desde = deMs(x.startTime), hasta = deMs(x.endTime); if (!id || desde === null) return "malo";
        if (x.type !== "ROAD_CLOSED" || /^none$/i.test(texto(x.currImpact, 20)) || desde > ahora || (hasta !== null && hasta <= ahora) || numero(x.expired) === 1) return null;
        const ps = [...texto(x.geoPolyline, 20_000).matchAll(/\[(-?[\d.]+),\s*(-?[\d.]+)\]/g)].map(m => [m[1], m[2]] as const), l = linea(ps, q.caja), p = lugar(x.longitude, x.latitude, q.caja), d = texto(x.name, 160);
        return corte(q, { id, estado: "cortado", causa: /event|parade|festival|race|marathon/i.test(texto(x.workEventType, 60)) ? "evento" : "obra", via: texto(x.road, 60) || null, comuna: "Toronto", detalle: d, desde, hasta, avisado: deMs(x.lastUpdated), puntos: l && l.length > 1 ? l : p ? [p] : [], trazo: (l?.length ?? 0) > 1, porHoras: texto(x.workPeriod, 30) !== "Continuous", programado: true, enlace: q.enlace ?? null });
    });
}

/** Quebec: «événements» trae también transbordadores y aeropuertos; solo pasan los que hablan de un cierre del camino. */
const QC_CAUSA: readonly (readonly [RegExp, Causa])[] = [[/hivernale/i, "temporada"], [/neige|poudrerie/i, "nieve"], [/glace|verglas/i, "hielo"], [/incendie/i, "incendio"], [/accident/i, "choque"], [/[ée]rosion|affaissement|bris de la structure/i, "socavon"], [/inondation|crue/i, "crecida"], [/glissement|[ée]boulement/i, "derrumbe"], [/arbre/i, "arbol"], [/manifestation/i, "manifestacion"], [/travaux|inspection|mesures pr[ée]ventives/i, "obra"]];
export function leeQuebec(cuerpo: string, { ahora }: Contexto, q: Local): Lectura {
    const { xs } = rasgos(cuerpo), Z = "America/Toronto";
    return recorre(xs, null, ({ p, g }) => {
        const id = texto(p.identifiant, 40), e = texto(p.entrave, 200); if (!id || !("entrave" in p)) return "malo";
        const estado: Estado | null = /^fermeture(?: compl[èe]te)?$/i.test(e) ? "cortado" : /^fermeture de \d+ voies? sur \d+|alternance|contresens/i.test(e) ? "parcial" : null, desde = iso(p.enVigueurDepuis, Z); if (!estado || (desde !== null && desde > ahora)) return null;
        const c = texto(p.cause, 100), ruta = texto(p.numeroRoute, 12);
        return corte(q, { id, estado, causa: QC_CAUSA.find(([r]) => r.test(c))?.[1] ?? null, via: ruta ? `Ruta ${ruta}` : texto(p.localisation, 60).split(/,| sur | entre /)[0] || null, comuna: texto(p.municipalite, 60) || null, region: /:([^)]+)\)/.exec(texto(p.regions, 60))?.[1] ?? null, detalle: [e, c, texto(p.localisation, 160)].filter(Boolean).join(". "), desde, avisado: desde, ...dibuja(g, q.caja), enlace: q.enlace ?? null });
    });
}

/** Nueva Zelandia: eventos de las carreteras nacionales. */
export function leeNz(cuerpo: string, { ahora }: Contexto, q: Local): Lectura {
    const { xs } = rasgos(cuerpo);
    return recorre(xs, null, ({ p, g }) => {
        const id = texto(p.GlobalID, 60), i = texto(p.impact, 40), desde = deMs(p.startDate), hasta = deMs(p.endDate); if (!id || !i) return "malo";
        const d = texto(p.eventComments, 240), estado: Estado | null = /^road closed$/i.test(i) ? "cortado" : /one lane|lane closure|stop\/go|single lane/i.test(d) ? "parcial" : null;
        if (texto(p.status, 20) !== "Active" || !estado || (desde !== null && desde > ahora) || (hasta !== null && hasta <= ahora)) return null;
        return corte(q, { id, estado, causa: causaInglesa(texto(p.eventDescription, 80)) ?? causaInglesa(texto(p.eventType, 40)), via: texto(p.locationArea, 60) || null, region: texto(p.eventIsland, 30) || null, detalle: d, desde, hasta, avisado: deMs(p.eventModified) ?? deMs(p.eventCreated), ...dibuja(g, q.caja), enlace: q.enlace ?? null });
    });
}

/** Australia Occidental: solo los cierres. «UpdateDate» es la hora de la copia, igual para casi todos: no sirve como hora del aviso. */
export function leeWa(cuerpo: string, _: Contexto, q: Local): Lectura {
    const { xs } = rasgos(cuerpo);
    return recorre(xs, null, ({ p, g }) => {
        const id = texto(p.Id, 30), t = texto(p.ClosureTyp, 60), i = texto(p.TrafficImp, 240); if (!id || !("ClosureTyp" in p)) return "malo";
        const estado: Estado | null = /re-?opened/i.test(i) ? null : /^road closed/i.test(t) ? "cortado" : /specified conditions/i.test(t) ? "restringido" : null; if (!estado) return null;
        return corte(q, { id, estado, causa: causaInglesa(texto(p.IncidentTy, 80)), via: texto(p.Road, 60) || null, comuna: texto(p.Suburb, 60).replace(/^-$/, "") || null, region: texto(p.Region, 60) || null, detalle: [texto(p.Location, 160), i].filter(Boolean).join(". "), ...dibuja(g, q.caja), enlace: q.enlace ?? null });
    });
}

/** Iowa: capa 511 de los estados con CARS. */
export function leeIowa(cuerpo: string, { ahora }: Contexto, q: Local): Lectura {
    const { xs } = rasgos(cuerpo), hora = (d: unknown, h: unknown) => { const a = /^(\d{4})(\d\d)(\d\d)$/.exec(texto(d, 8)), b = /^(\d\d)(\d\d)\d\d$/.exec(texto(h, 6)); return a ? iso(`${a[1]}-${a[2]}-${a[3]}T${b ? `${b[1]}:${b[2]}` : "00:00"}`, "America/Chicago") : null; };
    return recorre(xs, null, ({ p, g }) => {
        const id = texto(p.ID, 40), s = texto(p.STYLE, 30), f = texto(p.phrase, 60); if (!id || !s) return "malo";
        const estado: Estado | null = s === "closure" && /^closed$/i.test(f) ? "cortado" : s === "lane_closure" ? "parcial" : null, hasta = hora(p.ExpireDate, p.ExpireTime); if (!estado || (hasta !== null && hasta <= ahora)) return null;
        const d = texto(p.headline, 200), c = texto(p.cause, 120);
        return corte(q, { id, estado, causa: causaInglesa(c), via: texto(p.Route, 60) || null, detalle: [d, c].filter(Boolean).join(" "), avisado: hora(p.IssueDate, p.IssueTime), hasta, porHoras: Boolean(texto(p.StartTime, 20)), ...dibuja(g, q.caja), enlace: enlace(p.linktxt, ["511ia.org"]) });
    });
}

/** Madrid: incidencias de la vía pública. El corte se lee del texto; «previsión» es un plan. */
export function leeMadrid(cuerpo: string, { ahora }: Contexto, q: Local): Lectura {
    const r = xml(cuerpo), Z = "Europe/Madrid"; if (r.n !== "Incidencias") throw new Error("no es la lista que se esperaba");
    return recorre(r.h.filter(x => x.n === "Incidencia"), null, x => {
        const id = texto(dice(x, "id_incidencia"), 30), d = texto(dice(x, "descripcion"), 240), desde = iso(dice(x, "fh_inicio"), Z), hasta = iso(dice(x, "fh_final"), Z); if (!id || !d) return "malo";
        const estado: Estado | null = /corte (?:total|completo|de (?:la )?(?:circulaci[oó]n|calle|v[ií]a|tr[aá]fico))|cortad[oa] (?:al tr[aá]fico|totalmente)|cierre (?:total|completo)|calle cortada/i.test(d) ? "cortado" : /corte parcial|carril(?:es)? (?:cortad|cerrad)|ocupaci[oó]n (?:de|del) (?:\w+ )?carril|reducci[oó]n de carril|cortes? (?:de carril|intermitentes?|altern\w+|puntual\w*)/i.test(`${d} ${dice(x, "nom_tipo_incidencia")}`) ? "parcial" : null;
        if (!estado || (desde !== null && desde > ahora) || (hasta !== null && hasta <= ahora)) return null;
        const p = lugar(dice(x, "longitud"), dice(x, "latitud"), q.caja), t = dice(x, "nom_tipo_incidencia");
        return corte(q, { id, estado, causa: dice(x, "es_accidente") === "S" ? "choque" : dice(x, "es_obras") === "S" ? "obra" : /manifestaci/i.test(t) ? "manifestacion" : /evento/i.test(t) ? "evento" : null, via: texto(/^(?:(?:Sta|Sto|Avda|Av|Pza|Pl|Gta|Ctra|Dr|D|C)\. ?|[^.,:])+/.exec(d)?.[0] ?? "", 60) || null, comuna: "Madrid", detalle: d, desde, hasta, puntos: p ? [p] : [], porHoras: /horario|de \d{1,2}[:.]\d\d a \d/i.test(d), programado: /previsi[oó]n|previst/i.test(d), enlace: q.enlace ?? null });
    });
}

/** Hong Kong: noticias especiales de tránsito. También avisa cuándo se abrió, y eso vale tanto como el corte. */
export function leeHongKong(cuerpo: string, _: Contexto, q: Local): Lectura {
    const r = xml(cuerpo); if (r.n !== "list") throw new Error("no es la lista que se esperaba");
    return recorre(r.h.filter(x => x.n === "message"), null, x => {
        const id = texto(dice(x, "INCIDENT_NUMBER"), 40), d = texto(dice(x, "CONTENT_EN"), 260), f = iso(dice(x, "ANNOUNCEMENT_DATE"), "Asia/Hong_Kong"); if (!id || !d) return "malo";
        const estado: Estado | null = /re-?open/i.test(d) || dice(x, "INCIDENT_STATUS_EN") === "CLOSED" ? "abierto" : /\blanes?\b.*(?:closed|blocked)|part of/i.test(d) ? "parcial" : /closed|blocked|suspend/i.test(d) ? "cortado" : null; if (!estado) return null;
        const p = lugar(dice(x, "LONGITUDE"), dice(x, "LATITUDE"), q.caja);
        return corte(q, { id, estado, parte: /slip road\b[^.]{0,80}\b(?:closed|blocked)/i.test(d) ? "ramal" : null, causa: causaInglesa(`${dice(x, "INCIDENT_HEADING_EN")} ${dice(x, "INCIDENT_DETAIL_EN")}`.replace(/road incident/i, "")), via: texto(dice(x, "LOCATION_EN"), 80) || null, comuna: texto(dice(x, "DISTRICT_EN"), 40) || null, region: "Hong Kong", detalle: d, avisado: f, puntos: p ? [p] : [], enlace: q.enlace ?? null });
    });
}

/** California: cierres programados de Caltrans. Solo cuentan los que la cuadrilla avisó que empezaron (1097) y que no avisó que terminó (1098) ni anuló (1022). */
export function leeCaltrans(cuerpo: string, { ahora }: Contexto, q: Local): Lectura {
    const r = objeto(json(cuerpo)); if (!Array.isArray(r.data)) throw new Error("no es la lista que se esperaba");
    return recorre(r.data.map(x => objeto(objeto(x).lcs)), null, x => {
        const c = objeto(x.closure), b = objeto(objeto(x.location).begin), e = objeto(objeto(x.location).end), t = objeto(c.closureTimestamp), cod = (n: string) => objeto(c[`code${n}`])[`isCode${n}`] === "true", seg = (v: unknown) => deMs((numero(v) ?? 0) * 1000), id = texto(x.index, 60); if (!id || !c.typeOfClosure) return "malo";
        const hasta = c.isClosureEndIndefinite === "true" ? null : seg(t.closureEndEpoch); if (!cod("1097") || cod("1098") || cod("1022") || c.typeOfClosure === "Moving" || (hasta !== null && hasta <= ahora)) return null;
        const p = [lugar(b.beginLongitude, b.beginLatitude, q.caja), lugar(e.endLongitude, e.endLatitude, q.caja)].filter(v => v !== null), donde = texto(c.facility, 40), inicio = seg(objeto(objeto(c.code1097).code1097Timestamp).code1097Epoch);
        // «HOV» es una pista de la misma autopista: cerrarla entera deja pasar por las otras.
        const salida = /ramp|connector|collector/i.test(donde), pista = /^hov$/i.test(donde), puntos = p.length === 2 && p[0]![0] === p[1]![0] && p[0]![1] === p[1]![1] ? [p[0]!] : p;
        return corte(q, { id, parte: salida ? "ramal" : null, estado: c.typeOfClosure === "Full" && !pista ? "cortado" : "parcial", causa: causaInglesa(texto(c.typeOfWork, 80)) ?? "obra", via: texto(b.beginRoute, 20) || null, comuna: texto(b.beginNearbyPlace, 60) || null, region: texto(b.beginCounty, 60) || null, detalle: `${salida || pista ? `${donde}. ` : ""}${texto(b.beginLocationName, 100)}. ${texto(c.typeOfWork, 60)}`, desde: inicio ?? seg(t.closureStartEpoch), hasta, avisado: inicio, puntos, enlace: q.enlace ?? null });
    });
}

/** Islandia: estado del piso por tramo. Sin geometría en este servicio: queda el nombre del tramo. «No se atiende en invierno» no es una novedad. */
export function leeIslandia(cuerpo: string, _: Contexto, q: Local): Lectura {
    const r = json(cuerpo); if (!Array.isArray(r)) throw new Error("no es la lista que se esperaba");
    const generado = Math.max(...r.slice(0, 5).map(x => iso(objeto(x).DagsKeyrtUt) ?? 0)) || null;
    return recorre(r.map(objeto), generado, x => {
        const id = texto(x.IdButur, 30), e = texto(x.AstandYfirbord, 40); if (!id || !e) return "malo";
        const c: Causa | null = e === "OFAERT_VEDUR" ? "viento" : null; if (!/^(?:OFAERT_VEDUR|LOKAD|OFAERT)$/.test(e) && x.AstandVidbotaruppl !== "ALLUR_AKSTUR_BANN") return null;
        return corte(q, { id, estado: "cortado", causa: c, via: texto(x.FulltNafnButs, 100) || null, detalle: texto(x.AstandLysing, 100), desde: iso(x.DagsButurBreyttist), avisado: iso(x.DagsButurBreyttist), enlace: q.enlace ?? null });
    });
}

