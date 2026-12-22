import {
    formatAR, formatEmail, formatLocation, formatPhone, formatSMS, formatURL, formatWhatsApp, formatWiFi,
    type ARData, type BitcoinData, type EmailData, type EventData, type LocationData, type MeCardData, type QRType, type SMSData, type VCardData, type WhatsAppData, type WiFiData,
} from "@/utils/qr-data-formats";
import { bitcoinQr, eventoQr, mecardQr, validarEvento, vcardQr } from "@/lib/tools/qr-formatos";

/** Lo escrito en cada tipo de QR. Vive junto para no perderlo al cambiar de tipo y volver. */
export interface DatosQr {
    url: string; text: string; phone: string;
    email: EmailData; sms: SMSData; whatsapp: WhatsAppData; wifi: WiFiData; vcard: VCardData; mecard: MeCardData;
    location: LocationData; event: EventData; bitcoin: BitcoinData; ar: ARData;
}
export const DATOS_INICIALES: DatosQr = {
    url: "https://devnico.cl", text: "", phone: "",
    email: { to: "" }, sms: { phone: "" }, whatsapp: { phone: "" }, wifi: { ssid: "", encryption: "WPA" }, vcard: { firstName: "", version: "3.0" }, mecard: { name: "" },
    location: { format: "google", query: "" }, event: { title: "", startDate: "" }, bitcoin: { address: "" }, ar: { title: "", glb: "", usdz: "", poster: "" },
};

/** El texto que va dentro del QR, o vacío si todavía falta algo. */
export function contenidoQr(tipo: QRType, d: DatosQr): string {
    switch (tipo) {
        case "url": return formatURL(d.url);
        case "text": return d.text;
        case "email": return formatEmail(d.email);
        case "phone": return formatPhone(d.phone);
        case "sms": return formatSMS(d.sms);
        case "whatsapp": return formatWhatsApp(d.whatsapp);
        // WPA o WEP sin contraseña daría un QR que no conecta: se espera a que la escriban.
        case "wifi": return d.wifi.encryption !== "nopass" && !d.wifi.password ? "" : formatWiFi(d.wifi);
        case "vcard": return vcardQr(d.vcard);
        case "mecard": return mecardQr(d.mecard);
        case "location": return formatLocation(d.location);
        case "event": return eventoQr(d.event);
        case "bitcoin": return bitcoinQr(d.bitcoin);
        case "ar": return formatAR(d.ar);
    }
}

export function errorUbicacion({ latitude: lat, longitude: lon }: LocationData): string | null {
    if (lat === undefined && lon === undefined) return null;
    if (lat === undefined || lon === undefined) return "Completa latitud y longitud, o deja las dos vacías.";
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) return "La latitud va de −90 a 90.";
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) return "La longitud va de −180 a 180.";
    return null;
}
export const errorContenido = (tipo: QRType, d: DatosQr): string | null => tipo === "event" ? validarEvento(d.event) : tipo === "location" ? errorUbicacion(d.location) : null;
