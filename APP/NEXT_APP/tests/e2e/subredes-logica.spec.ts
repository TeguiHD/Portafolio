import { expect, test } from "@playwright/test";
import { calculateIPv4Subnet, calculateIPv6Subnet, compressIPv6, dividirRed, estaDentro, isValidIPv6, leerRed, prefijoDeMascara } from "../../src/lib/tools/subredes";

test("lee una red con prefijo, con máscara o sola", () => {
    expect(leerRed(" 192.168.1.0 / 24 ")).toEqual({ ip: "192.168.1.0", prefijo: 24 });
    expect(leerRed("10.0.0.0 255.255.240.0")).toEqual({ ip: "10.0.0.0", prefijo: 20 });
    expect(leerRed("2001:db8::/48")).toEqual({ ip: "2001:db8::", prefijo: 48 });
    expect(leerRed("8.8.8.8")).toEqual({ ip: "8.8.8.8", prefijo: null });
    expect(prefijoDeMascara("255.255.255.255")).toBe(32);
    expect(prefijoDeMascara("0.0.0.0")).toBe(0);
    expect(prefijoDeMascara("255.0.255.0")).toBeNull();
});
test("IPv4: red, broadcast y rango útil, con los bordes /0, /31 y /32", () => {
    expect(calculateIPv4Subnet("192.168.1.130", 26)).toMatchObject({ networkAddress: "192.168.1.128", broadcastAddress: "192.168.1.191", firstUsable: "192.168.1.129", lastUsable: "192.168.1.190", usableHosts: 62, subnetMask: "255.255.255.192", wildcardMask: "0.0.0.63", rango: "Privada (RFC 1918)" });
    expect(calculateIPv4Subnet("8.8.8.8", 0)).toMatchObject({ networkAddress: "0.0.0.0", broadcastAddress: "255.255.255.255", totalHosts: 4_294_967_296 });
    expect(calculateIPv4Subnet("10.0.0.1", 31).usableHosts).toBe(2);
    expect(calculateIPv4Subnet("10.0.0.1", 32)).toMatchObject({ usableHosts: 1, firstUsable: "10.0.0.1", lastUsable: "10.0.0.1" });
});
test("IPv6: abrevia como la RFC 5952 y calcula el último", () => {
    expect(compressIPv6("2001:0db8:0000:0000:0000:0000:0000:0001")).toBe("2001:db8::1");
    expect(calculateIPv6Subnet("2001:db8::1", 64)).toMatchObject({ networkAddress: "2001:db8::", lastAddress: "2001:db8::ffff:ffff:ffff:ffff", totalAddresses: "2^64" });
    expect(isValidIPv6("1:2:3:4:5:6:7:8::")).toBe(false);
});
test("divide en partes iguales sin armar listas enormes, y sabe si una IP está dentro", () => {
    const d = dividirRed("192.168.1.77", 24, 26)!;
    expect(d.total).toBe(4n);
    expect(d.partes.map((p) => p.red)).toEqual(["192.168.1.0/26", "192.168.1.64/26", "192.168.1.128/26", "192.168.1.192/26"]);
    expect(d.partes[1]).toEqual({ red: "192.168.1.64/26", primero: "192.168.1.65", ultimo: "192.168.1.126", broadcast: "192.168.1.127" });
    expect(dividirRed("10.0.0.0", 8, 30)!.total).toBe(4_194_304n);
    expect(dividirRed("10.0.0.0", 8, 30)!.partes).toHaveLength(256);
    expect(dividirRed("2001:db8::", 48, 64)!.partes[1]!.red).toBe("2001:db8:0:1::/64");
    expect(dividirRed("10.0.0.0", 24, 16)).toBeNull();
    // El último bloque del espacio IPv4 no se pasa de 255.255.255.255.
    expect(dividirRed("255.255.255.0", 24, 25)!.partes[1]!.broadcast).toBe("255.255.255.255");
    expect(estaDentro("192.168.1.200", "192.168.1.0", 25)).toBe(false);
    expect(estaDentro("192.168.1.20", "192.168.1.0", 25)).toBe(true);
    expect(estaDentro("2001:db8:0:1::5", "2001:db8::", 48)).toBe(true);
    expect(estaDentro("::1", "10.0.0.0", 8)).toBeNull();
});
