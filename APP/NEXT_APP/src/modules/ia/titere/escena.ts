import { crearKit, GIRO, Pose } from "@/modules/barrio/kit";
import { crearMotorBarrio, MAX_PIEZAS, type Obra, type Vista } from "@/modules/barrio/motor";
import { acercar, REPOSO, type Gesto } from "./gesto";
import { pintarPaisaje } from "./paisaje";
import { TITERES, type NombreTitere } from "./personajes";

/**
 * El escenario: dibuja al títere con el motor de la calle y lo mueve según el gesto que le entregue `leer` en cada cuadro.
 * Corre en el hilo de la página porque la cámara también llega ahí; son unos 8.000 triángulos.
 */
export interface Video { archivo: Blob; tipo: string; extension: "mp4" | "webm" }
const LADO_VIDEO = 720, CAMBIO = 0.24, AJUSTE = 0.42;

export function crearEscena(lienzo: HTMLCanvasElement, fondo: HTMLCanvasElement, { modesto, anima }: { modesto: boolean; anima: () => boolean }) {
    const motor = crearMotorBarrio(lienzo, { modesto }), g: Gesto = structuredClone(REPOSO), pose = new Pose(), obras = new Map<NombreTitere, Obra>();
    const vista: Vista = { ancho: 1, alto: 1, dpr: 1, giro: -GIRO, elevacion: -0.42, noche: 0, poses: new Float32Array(MAX_PIEZAS * 12), extra: new Float32Array(MAX_PIEZAS * 2), segundos: 0 };
    vista.poses.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
    let actual: Gesto = REPOSO, quien: NombreTitere = "zorro", siguiente: NombreTitere | null = null, baja = 1, sube = false, leer: (t: number) => Gesto = () => REPOSO, cuadro = 0, antes = 0, t = 0, ve = true, risa = 0, cerrado = false;
    let grabacion: { c: HTMLCanvasElement; g: CanvasRenderingContext2D; telon: HTMLCanvasElement; de: NombreTitere | null } | null = null;

    const obraDe = (n: NombreTitere): Obra => {
        let o = obras.get(n);
        if (!o) { const p = TITERES.find((x) => x.nombre === n)!, k = crearKit({ modesto }); k.sombra(0, 0.1, 3.7, 3.3, 0.7); p.modelar(k, g); o = { ...motor.preparar(k.terminar()), limites: p.marco }; obras.set(n, o); }
        return o;
    };
    const telon = () => { const c = fondo.getContext("2d"); if (c && fondo.width > 1) pintarPaisaje(c, fondo.width, fondo.height, siguiente ?? quien); };
    function medir(ancho: number, alto: number, dpr: number) {
        if (ancho < 2 || alto < 2) return;
        vista.ancho = ancho; vista.alto = alto; vista.dpr = dpr; fondo.width = Math.round(ancho * dpr); fondo.height = Math.round(alto * dpr); telon(); pedir();
    }
    function dibujar(dt: number) {
        const quieto = !anima(); t += dt;
        const meta = leer(t); risa = Math.max(0, risa - dt / 1.3);
        // La risa de las cosquillas se suma a lo que ya esté haciendo.
        const r = Math.min(1, risa * 3) * (0.5 + 0.5 * Math.cos(risa * 34));
        actual = acercar(actual, risa ? { ...meta, boca: Math.max(meta.boca, 0.25 + r * 0.6), sonrisa: 1, cejas: 0.6, ojoI: Math.max(meta.ojoI, 0.62), ojoD: Math.max(meta.ojoD, 0.62), giro: [meta.giro[0] - 0.12 + r * 0.1, meta.giro[1], meta.giro[2] + 0.08 - r * 0.16] } : meta, dt);
        Object.assign(g, actual);
        // Cambiar de títere: el de ahora baja detrás del escenario y sube el otro.
        if (siguiente) { baja = quieto ? 1 : Math.min(1, baja + dt / CAMBIO); if (baja >= 1) { quien = siguiente; siguiente = null; sube = true; telon(); } }
        else if (sube) { baja = quieto ? 0 : Math.max(0, baja - dt / AJUSTE); if (!baja) sube = false; }
        const o = obraDe(quien), m = o.limites, u = 1 - baja, alzado = siguiente ? baja * baja : 1 - (1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2), corre = alzado * (m.arriba - m.abajo) * 1.08;
        for (const p of o.piezas) { pose.nueva(); p.mueve?.(pose, 0, quieto ? 0 : t); vista.poses.set(pose.m, p.indice * 12); }
        vista.segundos = quieto ? 0 : t;
        motor.pintar({ ...o, limites: { izq: m.izq, der: m.der, abajo: m.abajo + corre, arriba: m.arriba + corre } }, vista);
        if (grabacion) {
            const { c, g: s, telon: f } = grabacion; if (grabacion.de !== quien) { grabacion.de = quien; pintarPaisaje(f.getContext("2d")!, c.width, c.height, quien); }
            const k = Math.max(c.height / lienzo.height, c.width / lienzo.width * Math.min(1, lienzo.width / lienzo.height)); s.drawImage(f, 0, 0); s.drawImage(lienzo, (c.width - lienzo.width * k) / 2, c.height - lienzo.height * k, lienzo.width * k, lienzo.height * k);
            s.font = "600 22px system-ui, sans-serif"; s.fillStyle = "rgba(255,255,255,.82)"; s.textAlign = "right"; s.fillText("devnico.cl/ia/titere", c.width - 22, c.height - 22);
        }
    }
    function pedir() { if (!cuadro && ve && !cerrado) cuadro = requestAnimationFrame(paso); }
    function paso(ahora: number) {
        cuadro = 0; if (cerrado || motor.perdido()) return;
        const dt = Math.min(0.05, antes ? (ahora - antes) / 1000 : 0.016); antes = ahora; dibujar(dt); pedir();
    }
    return {
        medir, telon,
        pon(n: NombreTitere) { if (n === quien && !siguiente) { if (baja >= 1) sube = true; } else siguiente = n; pedir(); },
        leeDe(f: (t: number) => Gesto) { leer = f; }, noche(v: number) { vista.noche = v; },
        ve(si: boolean) { ve = si; antes = 0; if (si) pedir(); else { cancelAnimationFrame(cuadro); cuadro = 0; } },
        cosquillas() { risa = 1; pedir(); },
        /** Lo que hace ahora mismo, para las pruebas. */
        get gesto() { return actual; }, get titere() { return siguiente ?? quien; },
        /** Graba lo que se ve, en un cuadrado. Se detiene con `parar`, que entrega el video. */
        grabar(sonido: MediaStream | null) {
            const c = Object.assign(document.createElement("canvas"), { width: LADO_VIDEO, height: LADO_VIDEO }), f = Object.assign(document.createElement("canvas"), { width: LADO_VIDEO, height: LADO_VIDEO });
            const tipo = ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((x) => MediaRecorder.isTypeSupported(x)) ?? "", flujo = c.captureStream(30);
            for (const p of sonido?.getAudioTracks() ?? []) flujo.addTrack(p.clone());
            grabacion = { c, g: c.getContext("2d")!, telon: f, de: null };
            const trozos: Blob[] = [], r = new MediaRecorder(flujo, { ...(tipo ? { mimeType: tipo } : {}), videoBitsPerSecond: 3_500_000 }); r.ondataavailable = (e) => { if (e.data.size) trozos.push(e.data); }; r.start(500);
            return { parar: () => new Promise<Video>((ok) => { r.onstop = () => { flujo.getTracks().forEach((p) => p.stop()); grabacion = null; const limpio = (r.mimeType || tipo).split(";")[0] || "video/webm"; ok({ archivo: new Blob(trozos, { type: limpio }), tipo: limpio, extension: limpio === "video/mp4" ? "mp4" : "webm" }); }; if (r.state === "inactive") r.onstop?.(new Event("stop")); else r.stop(); }) };
        },
        cerrar() { cerrado = true; cancelAnimationFrame(cuadro); for (const o of obras.values()) o.soltar(); motor.gl.getExtension("WEBGL_lose_context")?.loseContext(); },
    };
}
export type Escena = ReturnType<typeof crearEscena>;
