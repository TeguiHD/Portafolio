import type { Malla } from "../esquina/escena.js";

/**
 * Escribe la malla de la esquina como un archivo GLB (glTF 2.0 binario), sin librerías. Los vértices repetidos se unen, así pesa
 * cerca de la mitad. Lo usan el botón de descarga de /3d y scripts/esquina-glb.mjs.
 * `escala`: 1 deja la maqueta en metros reales; para ponerla sobre una mesa en realidad aumentada, 0.02.
 */
export function glb({ posiciones, normales, colores, indices }: Malla, { escala = 1, nombre = "La esquina" } = {}): Uint8Array<ArrayBuffer> {
    const unicos = new Map<string, number>(), de: number[] = [], vuelta = new Uint32Array(posiciones.length / 3);
    for (let i = 0; i < vuelta.length; i++) {
        const j = i * 3;
        let clave = "";
        for (let k = 0; k < 3; k++) clave += `${Math.round(posiciones[j + k] * 1e4)},${Math.round(normales[j + k] * 500)},${Math.round(colores[j + k] * 65535)};`;
        let v = unicos.get(clave);
        if (v === undefined) { v = de.length; unicos.set(clave, v); de.push(i); }
        vuelta[i] = v;
    }
    const n = de.length, punto = new Float32Array(n * 3), normal = new Float32Array(n * 3), color = new Uint16Array(n * 4);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    de.forEach((i, v) => {
        const largo = Math.hypot(normales[i * 3], normales[i * 3 + 1], normales[i * 3 + 2]) || 1;
        for (let k = 0; k < 3; k++) {
            const p = punto[v * 3 + k] = posiciones[i * 3 + k];
            if (p < min[k]) min[k] = p;
            if (p > max[k]) max[k] = p;
            normal[v * 3 + k] = normales[i * 3 + k] / largo;
            color[v * 4 + k] = Math.round(Math.min(1, Math.max(0, colores[i * 3 + k])) * 65535);
        }
        color[v * 4 + 3] = 65535;
    });
    const indice = new Uint32Array(indices.length);
    for (let i = 0; i < indices.length; i++) indice[i] = vuelta[indices[i]];

    const partes = [punto, normal, color, indice], FLOTANTE = 5126, CORTO = 5123, ENTERO = 5125;
    let peso = 0;
    const bufferViews = partes.map((p, i) => { const v = { buffer: 0, byteOffset: peso, byteLength: p.byteLength, target: i === 3 ? 34963 : 34962 }; peso += p.byteLength; return v; });
    const gltf = {
        asset: { version: "2.0", generator: "devnico.cl/3d", copyright: "Nicoholas Lopetegui, devnico.cl" },
        scene: 0, scenes: [{ nodes: [0] }],
        nodes: [{ mesh: 0, name: nombre, ...(escala === 1 ? {} : { scale: [escala, escala, escala] }) }],
        meshes: [{ name: nombre, primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }],
        materials: [{ name: "Pintura", doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.8 } }],
        buffers: [{ byteLength: peso }], bufferViews,
        accessors: [
            { bufferView: 0, componentType: FLOTANTE, count: n, type: "VEC3", min, max },
            { bufferView: 1, componentType: FLOTANTE, count: n, type: "VEC3" },
            { bufferView: 2, componentType: CORTO, normalized: true, count: n, type: "VEC4" },
            { bufferView: 3, componentType: ENTERO, count: indice.length, type: "SCALAR" },
        ],
    };
    const crudo = new TextEncoder().encode(JSON.stringify(gltf)), largoTexto = Math.ceil(crudo.length / 4) * 4;
    const archivo = new Uint8Array(28 + largoTexto + peso), vista = new DataView(archivo.buffer);
    [0x46546c67, 2, archivo.length, largoTexto, 0x4e4f534a].forEach((x, i) => vista.setUint32(i * 4, x, true));
    archivo.fill(0x20, 20, 20 + largoTexto); archivo.set(crudo, 20);
    vista.setUint32(20 + largoTexto, peso, true); vista.setUint32(24 + largoTexto, 0x004e4942, true);
    let en = 28 + largoTexto;
    for (const p of partes) { archivo.set(new Uint8Array(p.buffer, p.byteOffset, p.byteLength), en); en += p.byteLength; }
    return archivo;
}
