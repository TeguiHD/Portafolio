/** Las reglas de redacción que comparten las dos pruebas de «Cómo se hizo»: la de los datos y la de la página. */
/** Relleno con tono de IA o de venta (diseño del catálogo, 21-11-2026, y reglas del sitio). */
const VETADAS = /intuitiv|potente|perfect[oa]|ideal para|optimizad|control total|privacidad total|sin esfuerzo|revolucionari|f[áa]cil(mente)?\b|incre[íi]ble|robust[oa]|de [úu]ltima generaci[óo]n|→/i;
/** Palabras en mayúsculas sostenidas: solo siglas conocidas. */
const SIGLAS = new Set(["INAPI", "SENAPRED", "ID", "ADS", "SUBTEL", "OFAC", "NIC", "PDF", "GS1", "OCR", "CMF", "W3C", "MP", "ASCII", "EXIF", "JSON", "HTML", "HTTPS", "HTTP", "DMARC", "DNSSEC", "SVG", "PNG", "JPEG", "WEBP", "AVIF", "UTF", "CIDR", "VLSM", "IPV4", "IPV6", "SHA", "HMAC", "UUID", "RFC", "NIST", "OWASP", "IANA", "WHATWG", "AFP", "UF", "UTM", "IVA", "RUT", "SII", "LIR", "BCN", "API", "ECMA", "ISO", "IEC", "LSB", "MIME", "CMYK", "RGBA", "HSL", "URL", "URLS", "CSV", "SIES", "PNGS", "JWT", "JWTS", "DNS", "TXT", "SPF", "DKIM", "MX", "QR", "ICO", "GIF", "BMP", "TIFF", "HEIC", "WASM", "ONNX", "SINIM", "LCP", "AA",
    "JPG", "ZIP", "KB", "HD", "HEX", "RGB", "CSS", "MECARD", "BIP", "README", "ITU", "BT", "UTC", "BIPM", "UAI", "DL", "EE", "UU",
    "GPS", "MIT", "XML", "CIPA", "DC", "XMP", "SP", "SSH", "MITRE", "ATT", "CK", "IP", "IPV", "TCP", "UDP", "AES", "RSA", "ECDSA", "HS", "RS", "PS", "ES",
    "IA", "AI", "MB", "GB", "UAX", "UTS", "CVE", "NVD", "VLSM", "TC", "WPA3", "SOA", "NS", "PTR", "CAA", "AAAA", "CNAME", "TTL", "HSTS", "TLS", "SSL", "PEM", "SPA", "URI", "ASN", "DOM", "WPA", "WEP", "OAuth", "IETF",
    /* marcas y nombres propios */ "FSRS", "TQRCG", "IS", "AFP", "UF", "SII", "BCN", "IPC", "INE", "CV"]);

export function problemas(donde: string, t: string): string[] {
    const malos: string[] = [];
    if (VETADAS.test(t)) malos.push(`${donde}: «${t.match(VETADAS)![0]}»`);
    if (/\p{Extended_Pictographic}/u.test(t)) malos.push(`${donde}: emoji`);
    for (const [p] of t.matchAll(/\b[A-ZÁÉÍÓÚÑ]{2,}[0-9]*\b/g)) if (!SIGLAS.has(p) && !SIGLAS.has(p.replace(/[0-9]+$/, ""))) malos.push(`${donde}: «${p}»`);
    return malos;
}
