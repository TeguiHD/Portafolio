import { useEffect, useId, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Contact, LocateFixed, ScanLine } from "lucide-react";
import { ArModelEditor } from "@/components/qr/ArModelEditor";
import { Accion, Campo, Selector } from "@/components/tools/mesa/MesaDos";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { leerQrDeImagen, leerWifi, separarNombre } from "@/lib/tools/qr-autorrelleno";
import type { DatosQr } from "@/lib/tools/qr-contenido";
import type { MapFormat, QRType, VCardData, WiFiData } from "@/utils/qr-data-formats";

const CHICA = "cl-entrada cl-chica";
function Linea({ label, ayuda, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; ayuda?: string }) {
    const id = useId();
    return <Campo etiqueta={label} ayuda={ayuda} htmlFor={id}><input id={id} type="text" className={CHICA} {...props} /></Campo>;
}
function Parrafo({ label, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
    const id = useId();
    return <Campo etiqueta={label} htmlFor={id}><textarea id={id} className="md-texto md-corto md-prosa" {...props} /></Campo>;
}

const MAPAS: { valor: MapFormat; texto: string }[] = [{ valor: "google", texto: "Google Maps" }, { valor: "apple", texto: "Apple Maps" }, { valor: "waze", texto: "Waze" }, { valor: "geo", texto: "Universal" }];
type ConContacto = "vcard" | "mecard" | "phone" | "sms" | "whatsapp";

/** Los campos de cada tipo de QR y lo que se puede llenar solo: tu ubicación, un contacto del teléfono o el QR de tu red. */
export function QrFormularios({ tipo, datos: d, alCambiar }: { tipo: QRType; datos: DatosQr; alCambiar: (cambio: (d: DatosQr) => DatosQr) => void }) {
    /** Cambia un campo del tipo dado sin tocar el resto. Recibe la versión más nueva: el GPS responde segundos después. */
    const poner = <K extends "email" | "sms" | "whatsapp" | "wifi" | "vcard" | "mecard" | "location" | "event" | "bitcoin">(k: K, cambio: Partial<DatosQr[K]>) => alCambiar((x) => ({ ...x, [k]: { ...x[k], ...cambio } }));

    const [ubicando, setUbicando] = useState(false), [precision, setPrecision] = useState<number | null>(null), [errorUbicacion, setErrorUbicacion] = useState<string | null>(null), [coordsAbiertas, setCoordsAbiertas] = useState(false);
    const usarUbicacion = () => {
        if (!("geolocation" in navigator)) { setErrorUbicacion("Este navegador no entrega la ubicación. Escribe la dirección."); return; }
        setUbicando(true); setErrorUbicacion(null); setPrecision(null);
        navigator.geolocation.getCurrentPosition((pos) => {
            poner("location", { latitude: Number(pos.coords.latitude.toFixed(6)), longitude: Number(pos.coords.longitude.toFixed(6)) });
            setPrecision(Math.round(pos.coords.accuracy)); setCoordsAbiertas(true); setUbicando(false);
        }, (err) => {
            setUbicando(false);
            setErrorUbicacion(err.code === err.PERMISSION_DENIED
                ? "No hay permiso para usar tu ubicación. Actívalo en el candado de la barra de direcciones, o escribe la dirección."
                : err.code === err.TIMEOUT ? "Tu ubicación tardó demasiado. Inténtalo otra vez o escribe la dirección." : "No se pudo obtener tu ubicación. Escribe la dirección.");
        }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    };

    // Selector de contactos del teléfono (Chrome en Android). En el PC no existe: el botón no aparece.
    const [puedeContactos, setPuedeContactos] = useState(false);
    useEffect(() => { setPuedeContactos("contacts" in navigator && "ContactsManager" in window); }, []);
    const elegirContacto = async (para: ConContacto) => {
        type Contactos = { select(p: string[], o: { multiple: boolean }): Promise<{ name?: string[]; tel?: string[]; email?: string[] }[]>; getProperties?(): Promise<string[]> };
        const contactos = (navigator as unknown as { contacts: Contactos }).contacts;
        try {
            const disponibles = (await contactos.getProperties?.()) ?? ["name", "tel", "email"];
            const [c] = await contactos.select(["name", "tel", "email"].filter((x) => disponibles.includes(x)), { multiple: false });
            if (!c) return;
            const nombre = c.name?.[0]?.trim() ?? "", tel = c.tel?.[0]?.trim() ?? "", correo = c.email?.[0]?.trim() ?? "";
            if (para === "vcard") { const n = separarNombre(nombre); alCambiar((x) => ({ ...x, vcard: { ...x.vcard, firstName: n.nombre || x.vcard.firstName, lastName: n.apellido || x.vcard.lastName, cellPhone: tel || x.vcard.cellPhone, email: correo || x.vcard.email } })); }
            else if (para === "mecard") alCambiar((x) => ({ ...x, mecard: { ...x.mecard, name: nombre || x.mecard.name, phone: tel || x.mecard.phone, email: correo || x.mecard.email } }));
            else if (para === "phone") alCambiar((x) => ({ ...x, phone: tel || x.phone }));
            else alCambiar((x) => ({ ...x, [para]: { ...x[para], phone: tel || x[para].phone } }));
        } catch { /* la persona cerró el selector */ }
    };
    const botonContactos = (para: ConContacto) => puedeContactos ? <div className="md-fila-acciones"><Accion icono={<Contact />} onClick={() => { void elegirContacto(para); }}>Elegir de mis contactos</Accion></div> : null;

    // Wi-Fi: ninguna web puede leer la clave de tu red; tu celular sí la muestra como QR al «Compartir» la red.
    const [red, setRed] = useState<{ leida?: string; error?: string } | null>(null), [leyendo, setLeyendo] = useState(false);
    const leerRed = async (archivo: File | undefined) => {
        if (!archivo) return;
        setLeyendo(true); setRed(null);
        try {
            const texto = await leerQrDeImagen(archivo), wifi = texto ? leerWifi(texto) : null;
            if (!texto) setRed({ error: "No encontramos un QR en la imagen. Prueba con una captura más nítida." });
            else if (!wifi) setRed({ error: "Ese QR no es de una red Wi-Fi." });
            else { alCambiar((x) => ({ ...x, wifi })); setRed({ leida: wifi.ssid }); }
        } catch { setRed({ error: "No se pudo abrir la imagen." }); } finally { setLeyendo(false); }
    };

    switch (tipo) {
        case "url": return <Linea label="Enlace" type="url" inputMode="url" value={d.url} onChange={(e) => { const url = e.target.value; alCambiar((x) => ({ ...x, url })); }} placeholder="https://ejemplo.com" />;
        case "text": return <Parrafo label="Texto" value={d.text} onChange={(e) => { const text = e.target.value; alCambiar((x) => ({ ...x, text })); }} placeholder="Escribe cualquier texto…" />;
        case "email": return (<>
            <Linea label="Correo de destino *" type="email" placeholder="correo@ejemplo.com" value={d.email.to} onChange={(e) => poner("email", { to: e.target.value })} />
            <Linea label="Asunto" value={d.email.subject ?? ""} onChange={(e) => poner("email", { subject: e.target.value })} />
            <Parrafo label="Mensaje" value={d.email.body ?? ""} onChange={(e) => poner("email", { body: e.target.value })} />
        </>);
        case "phone": return (<>{botonContactos("phone")}<Linea label="Teléfono" type="tel" value={d.phone} onChange={(e) => { const phone = e.target.value; alCambiar((x) => ({ ...x, phone })); }} placeholder="+56 9 1234 5678" /></>);
        case "sms": return (<>
            {botonContactos("sms")}
            <Linea label="Teléfono" type="tel" placeholder="+56 9 1234 5678" value={d.sms.phone} onChange={(e) => poner("sms", { phone: e.target.value })} />
            <Parrafo label="Mensaje" value={d.sms.message ?? ""} onChange={(e) => poner("sms", { message: e.target.value })} />
        </>);
        case "whatsapp": return (<>
            {botonContactos("whatsapp")}
            <Linea label="Número con código de país" type="tel" placeholder="+56 9 1234 5678" value={d.whatsapp.phone} onChange={(e) => poner("whatsapp", { phone: e.target.value })} />
            <Parrafo label="Mensaje predefinido" value={d.whatsapp.message ?? ""} onChange={(e) => poner("whatsapp", { message: e.target.value })} />
        </>);
        case "wifi": {
            const falta = !!d.wifi.ssid && d.wifi.encryption !== "nopass" && !d.wifi.password;
            return (<>
                <div className="md-campo">
                    <div className="md-fila-acciones">
                        <label className="md-accion qr-archivo" data-ocupado={leyendo || undefined}>
                            <span className="md-icono" aria-hidden="true"><ScanLine /></span>Leer el QR de tu red
                            <input type="file" accept="image/*" className="sr-only" disabled={leyendo} onChange={(e) => { void leerRed(e.target.files?.[0]); e.target.value = ""; }} />
                        </label>
                    </div>
                    <p className="cl-nota">Tu celular lo muestra en Ajustes → Wi-Fi → Compartir: sube una captura o tómale una foto.</p>
                    {red?.leida ? <p role="status" className="cl-nota md-ok">Red leída: {red.leida}. Revisa los datos y personaliza tu QR.</p> : null}
                    {red?.error ? <p role="alert" className="cl-nota md-mal">{red.error}</p> : null}
                </div>
                <Linea label="Nombre de la red (SSID)" autoComplete="off" value={d.wifi.ssid} onChange={(e) => poner("wifi", { ssid: e.target.value })} />
                <div className="md-campo">
                    <Linea label="Contraseña" type="password" autoComplete="off" disabled={d.wifi.encryption === "nopass"} aria-describedby={falta ? "qr-wifi-clave" : undefined} value={d.wifi.encryption === "nopass" ? "" : d.wifi.password ?? ""} onChange={(e) => poner("wifi", { password: e.target.value })} />
                    {falta ? <p id="qr-wifi-clave" className="cl-nota">Falta la contraseña. Si la red es abierta, elige «Sin contraseña».</p> : null}
                </div>
                <Campo etiqueta="Seguridad" htmlFor="qr-seguridad"><select id="qr-seguridad" className={CHICA} value={d.wifi.encryption} onChange={(e) => poner("wifi", { encryption: e.target.value as WiFiData["encryption"] })}><option value="WPA">WPA, WPA2 o WPA3</option><option value="WEP">WEP</option><option value="nopass">Sin contraseña</option></select></Campo>
                <Interruptor activo={!!d.wifi.hidden} alCambiar={(hidden) => poner("wifi", { hidden })}>Red oculta (no aparece en la lista de redes)</Interruptor>
            </>);
        }
        case "vcard": return (<>
            {botonContactos("vcard")}
            <div className="md-par"><Linea label="Nombre *" value={d.vcard.firstName} onChange={(e) => poner("vcard", { firstName: e.target.value })} /><Linea label="Apellido" value={d.vcard.lastName ?? ""} onChange={(e) => poner("vcard", { lastName: e.target.value })} /></div>
            <div className="md-par"><Linea label="Celular" type="tel" placeholder="+56 9 1234 5678" value={d.vcard.cellPhone ?? ""} onChange={(e) => poner("vcard", { cellPhone: e.target.value })} /><Linea label="Teléfono" type="tel" placeholder="+56 2 2345 6789" value={d.vcard.phone ?? ""} onChange={(e) => poner("vcard", { phone: e.target.value })} /></div>
            <Linea label="Correo" type="email" placeholder="correo@ejemplo.com" value={d.vcard.email ?? ""} onChange={(e) => poner("vcard", { email: e.target.value })} />
            <div className="md-par"><Linea label="Empresa" value={d.vcard.organization ?? ""} onChange={(e) => poner("vcard", { organization: e.target.value })} /><Linea label="Cargo" value={d.vcard.title ?? ""} onChange={(e) => poner("vcard", { title: e.target.value })} /></div>
            <Linea label="Sitio web" inputMode="url" placeholder="ejemplo.cl" value={d.vcard.website ?? ""} onChange={(e) => poner("vcard", { website: e.target.value })} />
            <Linea label="Dirección" placeholder="Calle 123, comuna, ciudad" value={d.vcard.address ?? ""} onChange={(e) => poner("vcard", { address: e.target.value })} />
            <Campo etiqueta="Versión" htmlFor="qr-vcard"><select id="qr-vcard" className={CHICA} value={d.vcard.version} onChange={(e) => poner("vcard", { version: e.target.value as VCardData["version"] })}><option value="3.0">vCard 3.0 (recomendada)</option><option value="2.1">vCard 2.1 (lectores antiguos)</option></select></Campo>
        </>);
        case "mecard": return (<>
            {botonContactos("mecard")}
            <Linea label="Nombre completo *" value={d.mecard.name} onChange={(e) => poner("mecard", { name: e.target.value })} />
            <Linea label="Teléfono" type="tel" placeholder="+56 9 1234 5678" value={d.mecard.phone ?? ""} onChange={(e) => poner("mecard", { phone: e.target.value })} />
            <Linea label="Correo" type="email" placeholder="correo@ejemplo.com" value={d.mecard.email ?? ""} onChange={(e) => poner("mecard", { email: e.target.value })} />
            <Linea label="Sitio web" inputMode="url" placeholder="ejemplo.cl" value={d.mecard.url ?? ""} onChange={(e) => poner("mecard", { url: e.target.value })} />
            <Linea label="Dirección" value={d.mecard.address ?? ""} onChange={(e) => poner("mecard", { address: e.target.value })} />
        </>);
        case "location": return (<>
            <Selector etiqueta="Aplicación de mapas" opciones={MAPAS} valor={d.location.format ?? "google"} alCambiar={(format) => poner("location", { format })} />
            <Linea label="Dirección o nombre del lugar" placeholder="Plaza Prat, Iquique" value={d.location.query ?? ""} onChange={(e) => poner("location", { query: e.target.value })} />
            <div className="md-campo">
                <div className="md-fila-acciones"><Accion icono={<LocateFixed />} onClick={usarUbicacion} disabled={ubicando}>Usar mi ubicación actual</Accion></div>
                <p className="cl-nota">Tu navegador te pedirá permiso. Las coordenadas no salen de tu equipo.</p>
                {precision !== null ? <p role="status" className="cl-nota md-ok">Ubicación lista (±{precision} m).</p> : null}
                {errorUbicacion ? <p role="alert" className="cl-nota md-mal">{errorUbicacion}</p> : null}
            </div>
            <details className="md-desplegable" open={coordsAbiertas} onToggle={(e) => { setCoordsAbiertas(e.currentTarget.open); }}>
                <summary>Coordenadas exactas</summary>
                <div className="md-par">
                    <Linea label="Latitud" type="number" step="any" min={-90} max={90} placeholder="-33.4489" value={d.location.latitude ?? ""} onChange={(e) => poner("location", { latitude: e.target.value === "" ? undefined : Number(e.target.value) })} />
                    <Linea label="Longitud" type="number" step="any" min={-180} max={180} placeholder="-70.6693" value={d.location.longitude ?? ""} onChange={(e) => poner("location", { longitude: e.target.value === "" ? undefined : Number(e.target.value) })} />
                </div>
            </details>
        </>);
        case "event": return (<>
            <Linea label="Título *" value={d.event.title} onChange={(e) => poner("event", { title: e.target.value })} />
            <Linea label="Lugar" value={d.event.location ?? ""} onChange={(e) => poner("event", { location: e.target.value })} />
            <div className="qr-fechas"><Linea label="Inicio *" type="datetime-local" value={d.event.startDate} onChange={(e) => poner("event", { startDate: e.target.value })} /><Linea label="Término" type="datetime-local" min={d.event.startDate || undefined} value={d.event.endDate ?? ""} onChange={(e) => poner("event", { endDate: e.target.value })} /></div>
            <Parrafo label="Descripción" value={d.event.description ?? ""} onChange={(e) => poner("event", { description: e.target.value })} />
            <p className="cl-nota">Escribe la hora de tu zona. El QR la guarda en UTC, así cada calendario la muestra a la hora correcta.</p>
        </>);
        case "bitcoin": return (<>
            <Linea label="Dirección Bitcoin *" spellCheck={false} autoComplete="off" className={`${CHICA} md-mono`} value={d.bitcoin.address} onChange={(e) => poner("bitcoin", { address: e.target.value })} />
            <Campo etiqueta="Monto en BTC (opcional)" htmlFor="qr-btc"><CampoNumero id="qr-btc" decimales={8} className={CHICA} valor={d.bitcoin.amount ?? null} alCambiar={(monto) => poner("bitcoin", { amount: monto ?? undefined })} /></Campo>
        </>);
        case "ar": return <ArModelEditor data={d.ar} onChange={(ar) => alCambiar((x) => ({ ...x, ar }))} />;
    }
}
