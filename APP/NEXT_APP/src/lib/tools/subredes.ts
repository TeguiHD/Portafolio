/**
 * Subredes IPv4 e IPv6: red, máscara, rango útil, división en partes iguales y si una dirección cae dentro. IPv6 usa
 * BigInt porque sus direcciones no caben en un número de JavaScript.
 */
export function isValidIPv4(ip: string): boolean {
    const parts = ip.split(".");
    if (parts.length !== 4) return false;
    return parts.every(part => {
        const num = parseInt(part, 10);
        return !isNaN(num) && num >= 0 && num <= 255 && part === String(num);
    });
}

export function ipv4ToNumber(ip: string): number {
    return ip.split(".").reduce((acc, octet) => (acc << 8) + parseInt(octet, 10), 0) >>> 0;
}

export function numberToIPv4(num: number): string {
    return [
        (num >>> 24) & 0xFF,
        (num >>> 16) & 0xFF,
        (num >>> 8) & 0xFF,
        num & 0xFF,
    ].join(".");
}

function ipv4ToBinary(ip: string): string {
    return ip.split(".").map(octet =>
        parseInt(octet, 10).toString(2).padStart(8, "0")
    ).join(".");
}

export function calculateIPv4Subnet(ip: string, cidr: number) {
    const ipNum = ipv4ToNumber(ip);
    const mask = cidr === 0 ? 0 : (~0 << (32 - cidr)) >>> 0;
    const network = (ipNum & mask) >>> 0;
    const broadcast = (network | (~mask >>> 0)) >>> 0;
    const totalHosts = Math.pow(2, 32 - cidr);
    const usableHosts = cidr >= 31 ? (cidr === 32 ? 1 : 2) : totalHosts - 2;
    const firstUsable = cidr >= 31 ? network : (network + 1) >>> 0;
    const lastUsable = cidr >= 31 ? broadcast : (broadcast - 1) >>> 0;
    const wildcard = (~mask) >>> 0;

    // La clase es historia (CIDR la reemplazó en 1993), pero todavía se pregunta en cursos.
    const firstOctet = (ipNum >>> 24) & 0xFF;
    let ipClass = "N/A";
    if (firstOctet >= 1 && firstOctet <= 126) ipClass = "A";
    else if (firstOctet >= 128 && firstOctet <= 191) ipClass = "B";
    else if (firstOctet >= 192 && firstOctet <= 223) ipClass = "C";
    else if (firstOctet >= 224 && firstOctet <= 239) ipClass = "D (Multicast)";
    else if (firstOctet >= 240 && firstOctet <= 255) ipClass = "E (Reservada)";

    const isPrivate =
        (firstOctet === 10) ||
        (firstOctet === 172 && ((ipNum >>> 16) & 0xFF) >= 16 && ((ipNum >>> 16) & 0xFF) <= 31) ||
        (firstOctet === 192 && ((ipNum >>> 16) & 0xFF) === 168);
    // Rangos especiales (RFC 6890): antes loopback, enlace local o CGNAT salían como «Pública».
    const b2 = (ipNum >>> 16) & 0xFF, b3 = (ipNum >>> 8) & 0xFF;
    const rango =
        isPrivate ? "Privada (RFC 1918)"
        : firstOctet === 127 ? "Loopback"
        : firstOctet === 169 && b2 === 254 ? "Enlace local (APIPA)"
        : firstOctet === 100 && b2 >= 64 && b2 <= 127 ? "Compartida CGNAT (RFC 6598)"
        : firstOctet === 0 ? "Esta red (0.0.0.0/8)"
        : (firstOctet === 192 && b2 === 0 && b3 === 2) || (firstOctet === 198 && b2 === 51 && b3 === 100) || (firstOctet === 203 && b2 === 0 && b3 === 113) ? "Documentación (RFC 5737)"
        : firstOctet === 198 && (b2 === 18 || b2 === 19) ? "Pruebas de red (RFC 2544)"
        : firstOctet >= 224 && firstOctet <= 239 ? "Multicast"
        : firstOctet >= 240 ? "Reservada"
        : "Pública";

    return {
        networkAddress: numberToIPv4(network),
        broadcastAddress: numberToIPv4(broadcast),
        subnetMask: numberToIPv4(mask),
        wildcardMask: numberToIPv4(wildcard),
        firstUsable: numberToIPv4(firstUsable),
        lastUsable: numberToIPv4(lastUsable),
        totalHosts,
        usableHosts,
        cidr,
        ipClass,
        isPrivate,
        rango,
        networkBinary: ipv4ToBinary(numberToIPv4(network)),
        maskBinary: ipv4ToBinary(numberToIPv4(mask)),
    };
}


function expandIPv6(ip: string): string {
    let parts = ip.split(":");
    const doubleCIndex = ip.indexOf("::");

    if (doubleCIndex !== -1) {
        const before = ip.substring(0, doubleCIndex).split(":").filter(Boolean);
        const after = ip.substring(doubleCIndex + 2).split(":").filter(Boolean);
        const missing = 8 - before.length - after.length;
        parts = [...before, ...Array(missing).fill("0000"), ...after];
    }

    return parts.map(p => p.padStart(4, "0")).join(":");
}

export function isValidIPv6(ip: string): boolean {
    if (ip === "::") return true;
    if (ip === "::1") return true;

    const doubleColonCount = (ip.match(/::/g) || []).length;
    if (doubleColonCount > 1) return false;
    // Un «:» suelto al inicio o al final (":1:2:3:4:5:6:7") pasaba como un grupo 0000.
    if ((ip.startsWith(":") && !ip.startsWith("::")) || (ip.endsWith(":") && !ip.endsWith("::"))) return false;
    // «::» reemplaza al menos un grupo: con 8 grupos escritos sobra.
    if (doubleColonCount === 1 && ip.split(":").filter(Boolean).length > 7) return false;

    try {
        const expanded = expandIPv6(ip);
        const parts = expanded.split(":");
        if (parts.length !== 8) return false;
        return parts.every(part => /^[0-9a-fA-F]{1,4}$/.test(part));
    } catch {
        return false;
    }
}

function ipv6ToBigInt(ip: string): bigint {
    const expanded = expandIPv6(ip);
    const hex = expanded.replace(/:/g, "");
    return BigInt("0x" + hex);
}

function bigIntToIPv6(num: bigint): string {
    const hex = num.toString(16).padStart(32, "0");
    const groups: string[] = [];
    for (let i = 0; i < 32; i += 4) {
        groups.push(hex.substring(i, i + 4));
    }
    return groups.join(":");
}

export function compressIPv6(ip: string): string {
    const expanded = expandIPv6(ip);
    const parts = expanded.split(":").map(p => p.replace(/^0+/, "") || "0");

    // El tramo más largo de ceros se abrevia «::» (RFC 5952).
    let bestStart = -1, bestLen = 0, curStart = -1, curLen = 0;
    for (let i = 0; i < parts.length; i++) {
        if (parts[i] === "0") {
            if (curStart === -1) curStart = i;
            curLen++;
            if (curLen > bestLen) { bestStart = curStart; bestLen = curLen; }
        } else {
            curStart = -1; curLen = 0;
        }
    }

    if (bestLen >= 2) {
        const before = parts.slice(0, bestStart);
        const after = parts.slice(bestStart + bestLen);
        const result = [...before, "", ...after].join(":");
        if (result.startsWith(":")) return ":" + result;
        if (result.endsWith(":")) return result + ":";
        return result;
    }

    return parts.join(":");
}

export function calculateIPv6Subnet(ip: string, prefix: number) {
    const ipBigInt = ipv6ToBigInt(ip);
    const totalBits = 128;
    const hostBits = totalBits - prefix;

    const mask = hostBits === 128 ? 0n : ((1n << BigInt(totalBits)) - 1n) ^ ((1n << BigInt(hostBits)) - 1n);
    const network = ipBigInt & mask;
    const lastAddress = network | ((1n << BigInt(hostBits)) - 1n);

    const totalAddresses = 1n << BigInt(hostBits);

    const networkStr = bigIntToIPv6(network);
    const lastStr = bigIntToIPv6(lastAddress);

    return {
        networkAddress: compressIPv6(networkStr),
        networkFull: networkStr,
        lastAddress: compressIPv6(lastStr),
        lastAddressFull: lastStr,
        prefix,
        totalAddresses: totalAddresses > BigInt(Number.MAX_SAFE_INTEGER)
            ? `2^${hostBits}`
            : totalAddresses.toString(),
        totalAddressesExact: totalAddresses.toString(),
        hostBits,
    };
}

/* ---------- Leer lo escrito ---------- */

export interface RedEscrita { ip: string; prefijo: number | null }
/** «192.168.1.0/24», «192.168.1.0 255.255.255.0», «192.168.1.0» o una IPv6 con o sin prefijo. */
export function leerRed(texto: string): RedEscrita {
    const [ip = "", resto = ""] = texto.trim().split(/\s*\/\s*|\s+/);
    if (/^\d{1,3}$/.test(resto)) return { ip, prefijo: Number(resto) };
    return { ip, prefijo: isValidIPv4(resto) ? prefijoDeMascara(resto) : null };
}
/** 255.255.255.0 → 24. Null si no es una máscara (unos seguidos de ceros). */
export function prefijoDeMascara(mascara: string): number | null {
    if (!isValidIPv4(mascara)) return null;
    const bits = ipv4ToNumber(mascara).toString(2).padStart(32, "0");
    return /^1*0*$/.test(bits) ? bits.lastIndexOf("1") + 1 : null;
}
export const versionDe = (ip: string): 4 | 6 | null => (isValidIPv4(ip) ? 4 : isValidIPv6(ip) ? 6 : null);

/** ¿La dirección cae dentro de la red? Null si no son de la misma versión. */
export function estaDentro(ip: string, red: string, prefijo: number): boolean | null {
    const v = versionDe(ip);
    if (!v || v !== versionDe(red)) return null;
    if (v === 4) return calculateIPv4Subnet(ip, prefijo).networkAddress === calculateIPv4Subnet(red, prefijo).networkAddress;
    return calculateIPv6Subnet(ip, prefijo).networkFull === calculateIPv6Subnet(red, prefijo).networkFull;
}

/** Tope de filas que se muestran al dividir: una /8 en /30 son más de cuatro millones. */
export const MAX_PARTES = 256;
export interface Parte { red: string; primero: string; ultimo: string; broadcast: string | null }
/** Divide una red en partes iguales de prefijo `nuevo`. `total` va como texto: en IPv6 puede ser enorme. */
export function dividirRed(ip: string, prefijo: number, nuevo: number): { total: bigint; partes: Parte[] } | null {
    const v = versionDe(ip);
    if (!v || nuevo < prefijo || nuevo > (v === 4 ? 32 : 128)) return null;
    const total = 1n << BigInt(nuevo - prefijo), cuantas = Number(total < BigInt(MAX_PARTES) ? total : BigInt(MAX_PARTES)), partes: Parte[] = [];
    if (v === 4) {
        const base = ipv4ToNumber(calculateIPv4Subnet(ip, prefijo).networkAddress), paso = 2 ** (32 - nuevo);
        for (let i = 0; i < cuantas; i++) {
            const s = calculateIPv4Subnet(numberToIPv4((base + i * paso) >>> 0), nuevo);
            partes.push({ red: `${s.networkAddress}/${nuevo}`, primero: s.firstUsable, ultimo: s.lastUsable, broadcast: nuevo >= 31 ? null : s.broadcastAddress });
        }
    } else {
        const base = ipv6ToBigInt(calculateIPv6Subnet(ip, prefijo).networkFull), paso = 1n << BigInt(128 - nuevo);
        for (let i = 0; i < cuantas; i++) {
            const s = calculateIPv6Subnet(bigIntToIPv6(base + BigInt(i) * paso), nuevo);
            partes.push({ red: `${s.networkAddress}/${nuevo}`, primero: s.networkAddress, ultimo: s.lastAddress, broadcast: null });
        }
    }
    return { total, partes };
}
