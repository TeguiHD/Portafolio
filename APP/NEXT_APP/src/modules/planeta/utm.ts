/** Latitud y longitud (WGS84) a metros UTM y de vuelta, con la serie de Krüger hasta n⁴: error bajo un milímetro dentro del huso. */
const A = 6_378_137, F = 1 / 298.257223563, K0 = 0.9996, RAD = Math.PI / 180, N = F / (2 - F);
const R = (A / (1 + N)) * (1 + N ** 2 / 4 + N ** 4 / 64), E = Math.sqrt(F * (2 - F));
const SERIE = [N / 2 - (2 * N ** 2) / 3 + (5 * N ** 3) / 16 + (41 * N ** 4) / 180, (13 * N ** 2) / 48 - (3 * N ** 3) / 5 + (557 * N ** 4) / 1440, (61 * N ** 3) / 240 - (103 * N ** 4) / 140, (49561 * N ** 4) / 161280];

export function aUtm(lat: number, lon: number, huso: number, sur: boolean): { x: number; y: number } {
    const s = Math.sin(lat * RAD), t = Math.sinh(Math.atanh(s) - E * Math.atanh(E * s)), l = ((((lon - (huso * 6 - 183)) % 360) + 540) % 360 - 180) * RAD;
    const xi = Math.atan2(t, Math.cos(l)), eta = Math.asinh(Math.sin(l) / Math.hypot(t, Math.cos(l)));
    let x = eta, y = xi;
    SERIE.forEach((c, i) => { const j = 2 * (i + 1); y += c * Math.sin(j * xi) * Math.cosh(j * eta); x += c * Math.cos(j * xi) * Math.sinh(j * eta); });
    return { x: 500_000 + K0 * R * x, y: (sur ? 10_000_000 : 0) + K0 * R * y };
}
const REGRESO = [N / 2 - (2 * N ** 2) / 3 + (37 * N ** 3) / 96 - N ** 4 / 360, N ** 2 / 48 + N ** 3 / 15 - (437 * N ** 4) / 1440, (17 * N ** 3) / 480 - (37 * N ** 4) / 840, (4397 * N ** 4) / 161280];
export function deUtm(x: number, y: number, huso: number, sur: boolean): { lat: number; lon: number } {
    const xi = (y - (sur ? 10_000_000 : 0)) / (K0 * R), eta = (x - 500_000) / (K0 * R);
    let a = xi, b = eta;
    REGRESO.forEach((c, i) => { const j = 2 * (i + 1); a -= c * Math.sin(j * xi) * Math.cosh(j * eta); b -= c * Math.cos(j * xi) * Math.sinh(j * eta); });
    const t = Math.sin(a) / Math.hypot(Math.sinh(b), Math.cos(a));
    let p = t;
    for (let i = 0; i < 4; i++) { const g = Math.sinh(E * Math.atanh((E * p) / Math.hypot(1, p))), q = p * Math.hypot(1, g) - g * Math.hypot(1, p); p += ((t - q) / Math.hypot(1, q)) * ((1 + (1 - E * E) * p * p) / ((1 - E * E) * Math.hypot(1, p))); }
    return { lat: Math.atan(p) / RAD, lon: huso * 6 - 183 + Math.atan2(Math.sinh(b), Math.cos(a)) / RAD };
}
