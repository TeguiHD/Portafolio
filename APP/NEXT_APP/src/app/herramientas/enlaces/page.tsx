"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { QrDeEnlace } from "@/components/tools/mesa/QrDeEnlace";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { descargarTexto, nombreArchivo } from "@/lib/tools/descargar";
import {
    botonHtml, enlaceCorreo, enlaceWhatsApp, enlacesEvento, enlacesMapa, horarioEvento, leerCorreos, telefonoValido, tramosWhatsApp,
    type Correo, type Evento, type Repetir,
} from "@/lib/tools/enlaces";
import "@/components/tools/chile/chile.css";

const SLUG = "enlaces";
type Tipo = "whatsapp" | "correo" | "calendario" | "mapa";
const TIPOS: { valor: Tipo; texto: string }[] = [{ valor: "whatsapp", texto: "WhatsApp" }, { valor: "correo", texto: "Correo" }, { valor: "calendario", texto: "Calendario" }, { valor: "mapa", texto: "Cómo llegar" }];
const REPETIR: [Repetir, string][] = [["", "No se repite"], ["DAILY", "Cada día"], ["WEEKLY", "Cada semana"], ["MONTHLY", "Cada mes"], ["YEARLY", "Cada año"]];
const MENSAJE = "Hola, vi su página y quiero cotizar.\n¿Atienden *esta semana*?";
const CORREO: Correo = { para: "ventas@ejemplo.cl", copia: "", asunto: "Quiero cotizar", cuerpo: "Hola:\n\nMe interesa su servicio. ¿Me envían los valores?" };
const EVENTO: Evento = { titulo: "Reunión de equipo", fecha: "", hora: "", horaFin: "", lugar: "", descripcion: "", repetir: "" };
const MAPA = "Museo Nacional de Bellas Artes, Santiago";
const ETIQUETAS = { negrita: "strong", cursiva: "em", tachado: "s", codigo: "code" } as const;
const BOTON: Record<Tipo, string> = { whatsapp: "Escríbenos por WhatsApp", correo: "Escríbenos un correo", calendario: "Agregar a mi calendario", mapa: "Cómo llegar" };

export default function GeneradorDeLinks() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false });
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);
    const [tipo, setTipo] = useState<Tipo>("whatsapp");
    const [telefono, setTelefono] = useState(""), [mensaje, setMensaje] = useState(MENSAJE);
    const [correo, setCorreo] = useState(CORREO), [evento, setEvento] = useState(EVENTO), [destino, setDestino] = useState(MAPA);
    const [telefonoVisto, setTelefonoVisto] = useState(false), [correoVisto, setCorreoVisto] = useState(false), [uid, setUid] = useState("evento");
    const [textoBoton, setTextoBoton] = useState<string | null>(null), [qrAbierto, setQrAbierto] = useState(false);

    // El ejemplo del calendario es de mañana: la fecha depende del día de quien mira, así que se pone al montar.
    useEffect(() => {
        const m = new Date(); m.setDate(m.getDate() + 1);
        const fecha = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}-${String(m.getDate()).padStart(2, "0")}`;
        setEvento((e) => (e.fecha ? e : { ...e, fecha }));
        setUid(crypto.randomUUID());
    }, []);

    const calendario = useMemo(() => enlacesEvento(evento, uid), [evento, uid]), mapa = useMemo(() => enlacesMapa(destino), [destino]);
    const enlace = tipo === "whatsapp" ? enlaceWhatsApp(telefono, mensaje) : tipo === "correo" ? enlaceCorreo(correo) : tipo === "calendario" ? calendario?.google ?? null : mapa?.google ?? null;
    const horario = horarioEvento(evento.fecha, evento.hora, evento.horaFin);
    const telefonoMal = telefono.trim() !== "" && !telefonoValido(telefono), correoMal = leerCorreos(correo.para) === null || leerCorreos(correo.copia) === null;
    const poner = (c: Partial<Evento>) => setEvento((e) => ({ ...e, ...c })), escribir = (c: Partial<Correo>) => setCorreo((x) => ({ ...x, ...c }));

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Generador de enlaces"} />;

    const entrada = (
        <>
            <LadoCabecera titulo="Qué abre" />
            <Selector etiqueta="Tipo de enlace" valor={tipo} alCambiar={(t) => { setTipo(t); setTextoBoton(null); }} opciones={TIPOS} />
            {tipo === "whatsapp" ? (
                <>
                    <Campo htmlFor="enlaces-telefono" etiqueta="Número de teléfono" ayuda="opcional">
                        <input id="enlaces-telefono" className="cl-entrada" type="tel" inputMode="tel" autoComplete="off" maxLength={24} placeholder="+56 9 1234 5678" value={telefono} aria-describedby="enlaces-telefono-ayuda" aria-invalid={(telefonoVisto && telefonoMal) || undefined}
                            onChange={(e) => { setTelefono(e.target.value); setTelefonoVisto(false); }} onBlur={() => setTelefonoVisto(true)} />
                        <p id="enlaces-telefono-ayuda" className="cl-nota">{telefono.trim() ? "Con código de país. A un celular chileno de 9 dígitos se le pone el 56." : "Sin número, quien lo abre elige a quién mandarle el mensaje: sirve para «Compartir»."}</p>
                        <p className="cl-estado cl-mal" role="status">{telefonoVisto && telefonoMal ? "Ese número no parece un teléfono: van solo dígitos, con o sin + adelante." : ""}</p>
                    </Campo>
                    <Campo htmlFor="enlaces-mensaje" etiqueta="Mensaje" ayuda="*negrita*, _cursiva_, ~tachado~">
                        <textarea id="enlaces-mensaje" className="cl-entrada md-texto md-prosa md-corto" rows={5} maxLength={1000} placeholder="Hola, me gustaría…" value={mensaje} onChange={(e) => setMensaje(e.target.value)} />
                    </Campo>
                </>
            ) : tipo === "correo" ? (
                <>
                    <Campo htmlFor="enlaces-correo" etiqueta="Destinatario" ayuda="uno o varios, separados por coma">
                        <input id="enlaces-correo" className="cl-entrada" type="text" inputMode="email" autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={600} value={correo.para} onChange={(e) => { escribir({ para: e.target.value }); setCorreoVisto(false); }} onBlur={() => setCorreoVisto(true)} />
                    </Campo>
                    <Campo htmlFor="enlaces-copia" etiqueta="Con copia a" ayuda="opcional">
                        <input id="enlaces-copia" className="cl-entrada" type="text" inputMode="email" autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={600} value={correo.copia} onChange={(e) => { escribir({ copia: e.target.value }); setCorreoVisto(false); }} onBlur={() => setCorreoVisto(true)} />
                    </Campo>
                    <p className="cl-estado cl-mal" role="status">{correoVisto && correoMal ? "Hay un correo mal escrito: revisa que tenga la forma nombre@dominio.cl." : ""}</p>
                    <Campo htmlFor="enlaces-asunto" etiqueta="Asunto"><input id="enlaces-asunto" className="cl-entrada" maxLength={200} value={correo.asunto} onChange={(e) => escribir({ asunto: e.target.value })} /></Campo>
                    <Campo htmlFor="enlaces-cuerpo" etiqueta="Texto del correo"><textarea id="enlaces-cuerpo" className="cl-entrada md-texto md-prosa md-corto" rows={5} maxLength={1500} value={correo.cuerpo} onChange={(e) => escribir({ cuerpo: e.target.value })} /></Campo>
                </>
            ) : tipo === "calendario" ? (
                <>
                    <Campo htmlFor="enlaces-titulo" etiqueta="Título del evento"><input id="enlaces-titulo" className="cl-entrada" maxLength={200} value={evento.titulo} onChange={(e) => poner({ titulo: e.target.value })} /></Campo>
                    <div className="en-cuando">
                        <Campo htmlFor="enlaces-fecha" etiqueta="Fecha"><input id="enlaces-fecha" className="cl-entrada" type="date" value={evento.fecha} onChange={(e) => poner({ fecha: e.target.value })} /></Campo>
                        <Campo htmlFor="enlaces-inicio" etiqueta="Inicio"><input id="enlaces-inicio" className="cl-entrada" type="time" value={evento.hora} onChange={(e) => poner({ hora: e.target.value })} /></Campo>
                        <Campo htmlFor="enlaces-fin" etiqueta="Fin"><input id="enlaces-fin" className="cl-entrada" type="time" disabled={!evento.hora} value={evento.horaFin} onChange={(e) => poner({ horaFin: e.target.value })} /></Campo>
                    </div>
                    <p className="cl-nota" aria-live="polite">{horario?.todoElDia ? "Sin hora de inicio: evento de día completo." : horario?.alDiaSiguiente ? "Termina al día siguiente (la hora de fin es anterior a la de inicio)." : horario && !evento.horaFin ? "Sin hora de fin: dura una hora." : ""}</p>
                    <Campo htmlFor="enlaces-repetir" etiqueta="Se repite"><select id="enlaces-repetir" className="cl-entrada" value={evento.repetir} onChange={(e) => poner({ repetir: e.target.value as Repetir })}>{REPETIR.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Campo>
                    <Campo htmlFor="enlaces-lugar" etiqueta="Lugar" ayuda="una dirección o el enlace de la videollamada"><input id="enlaces-lugar" className="cl-entrada" maxLength={300} value={evento.lugar} onChange={(e) => poner({ lugar: e.target.value })} /></Campo>
                    <Campo htmlFor="enlaces-descripcion" etiqueta="Descripción"><textarea id="enlaces-descripcion" className="cl-entrada md-texto md-prosa md-corto" rows={3} maxLength={1000} value={evento.descripcion} onChange={(e) => poner({ descripcion: e.target.value })} /></Campo>
                </>
            ) : (
                <Campo htmlFor="enlaces-destino" etiqueta="Adónde" ayuda="dirección, nombre del lugar o coordenadas">
                    <input id="enlaces-destino" className="cl-entrada" maxLength={300} value={destino} onChange={(e) => setDestino(e.target.value)} />
                    <p className="cl-nota">Quien lo abre ve la ruta desde donde esté. Con la comuna o la ciudad se evita que caiga en otra calle del mismo nombre.</p>
                </Campo>
            )}
        </>
    );
    const abrir = (href: string, nombre: ReactNode, principal = false) => <a className="md-accion" data-principal={principal || undefined} href={href} target="_blank" rel="noopener noreferrer">{nombre}</a>;
    const falta = tipo === "whatsapp" ? "Escribe un número o un mensaje." : tipo === "correo" ? "Escribe a quién va el correo." : tipo === "calendario" ? "Escribe el título y la fecha del evento." : "Escribe adónde hay que llegar.";
    const html = enlace ? botonHtml(enlace, textoBoton ?? BOTON[tipo]) : "";
    const resultado = (
        <>
            <LadoCabecera titulo="Tu enlace" />
            {tipo === "whatsapp" && mensaje.trim() ? (
                <div className="en-chat"><p className="sr-solo">Así se ve el mensaje:</p><p className="en-globo">{tramosWhatsApp(mensaje.trim()).map((t, i) => { const E = t.estilo ? ETIQUETAS[t.estilo] : null; return E ? <E key={i}>{t.texto}</E> : t.texto; })}</p></div>
            ) : null}
            {enlace ? (
                <>
                    <p className="md-codigo en-enlace" tabIndex={0} aria-label="Enlace generado">{enlace}</p>
                    <div className="md-fila-acciones">
                        <Accion principal onClick={() => void copiar(enlace, "enlace")}>{copiado === "enlace" ? "Copiado" : "Copiar enlace"}</Accion>
                        {tipo === "calendario" ? <>{abrir(enlace, "Abrir en Google")}{abrir(calendario!.outlook, "Abrir en Outlook")}</>
                            : tipo === "mapa" ? <>{abrir(enlace, "Google Maps")}{abrir(mapa!.waze, "Waze")}{abrir(mapa!.apple, "Mapas de Apple")}</>
                                : abrir(enlace, "Probar")}
                    </div>
                    <p className="cl-estado" role="status">{fallo ? "No se pudo copiar: selecciona el enlace y cópialo a mano." : ""}</p>
                    {tipo === "calendario" ? (
                        <div className="md-seccion">
                            <h3>Para iPhone, Outlook de escritorio y los demás</h3>
                            <p className="cl-nota">El enlace de arriba es de Google Calendar. El archivo .ics lo abre cualquier calendario.{evento.repetir ? " Outlook en la web no acepta la repetición por enlace: manda el archivo." : ""}</p>
                            <div className="md-fila-acciones"><Accion onClick={() => { descargarTexto(calendario!.ics, `${nombreArchivo(evento.titulo, "evento")}.ics`, "text/calendar"); trackImmediate("download", { type: "ics" }); }}>Descargar .ics</Accion></div>
                        </div>
                    ) : null}
                    {tipo === "mapa" ? <p className="cl-nota">«Copiar enlace» copia el de Google Maps, que funciona en cualquier teléfono. Para mandar otro, ábrelo y copia su dirección.</p> : null}
                    <details className="md-desplegable" onToggle={(e) => setQrAbierto(e.currentTarget.open)}><summary>Código QR</summary>{qrAbierto ? <QrDeEnlace enlace={enlace} nombre={`qr-${tipo}`} /> : null}</details>
                    <details className="md-desplegable">
                        <summary>Botón para tu página</summary>
                        <Campo htmlFor="enlaces-boton" etiqueta="Texto del botón"><input id="enlaces-boton" className="cl-entrada" maxLength={60} value={textoBoton ?? BOTON[tipo]} onChange={(e) => setTextoBoton(e.target.value)} /></Campo>
                        <pre className="md-codigo" tabIndex={0} aria-label="Código HTML del botón">{html}</pre>
                        <Accion onClick={() => void copiar(html, "html")}>{copiado === "html" ? "Copiado" : "Copiar HTML"}</Accion>
                    </details>
                </>
            ) : <p className="cl-nota">{falta}</p>}
            <Estado partes={[dondeSeProcesa(SLUG), "Enlaces oficiales de cada servicio, sin acortador"]} />
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="Generador de enlaces" entrada={entrada} resultado={resultado} />
            </main>
        </div>
    );
}
