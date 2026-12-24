import type { FaceLandmarker, NormalizedLandmark } from "@mediapipe/tasks-vision";
import { RUTAS_IA } from "@/lib/ia";
import { gestoDe, girosDe, type Gesto } from "./gesto";

/** La cámara y MediaPipe: entrega el gesto de la cara en cada cuadro nuevo. El video no se dibuja ni se guarda. */
export interface Cara { /** El último gesto, o null si no se ve una cara. */ gesto: () => Gesto | null; puntos: () => NormalizedLandmark[] | null; centrar: () => void; cerrar: () => void }

/** Cuadros que se promedian al empezar para saber cómo mira de frente cada persona, con su cámara más arriba o más abajo. */
const PARTIDA = 10;

async function crearLector(): Promise<FaceLandmarker> {
    const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision"), archivos = await FilesetResolver.forVisionTasks(RUTAS_IA.mediapipe);
    const con = (delegate: "GPU" | "CPU") => FaceLandmarker.createFromOptions(archivos, { baseOptions: { modelAssetPath: RUTAS_IA.cara, delegate }, runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
    try { return await con("GPU"); } catch { return con("CPU"); }
}

export async function abrirCara(video: HTMLVideoElement, vigente: () => boolean): Promise<Cara | null> {
    // Primero el permiso: si dice que no, no se baja nada.
    const flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, audio: false }), soltar = () => flujo.getTracks().forEach((t) => t.stop());
    let lector: FaceLandmarker;
    try { lector = await crearLector(); } catch (e) { soltar(); throw e; }
    if (!vigente()) { soltar(); lector.close(); return null; }
    video.srcObject = flujo; await video.play();
    let cuadro = 0, ultimo = -1, gesto: Gesto | null = null, puntos: NormalizedLandmark[] | null = null, cero: [number, number, number] = [0, 0, 0], van = 0, cerrada = false;
    const mirar = () => {
        if (cerrada) return;
        if (video.readyState >= 2 && video.currentTime !== ultimo) {
            ultimo = video.currentTime; const r = lector.detectForVideo(video, performance.now()), m = r.facialTransformationMatrixes[0]?.data;
            puntos = r.faceLandmarks[0] ?? null;
            if (m && r.faceBlendshapes[0]) {
                if (van < PARTIDA) { const g = girosDe(m); van++; cero = cero.map((v, i) => v + (g[i] - v) / van) as typeof cero; }
                gesto = gestoDe(r.faceBlendshapes[0].categories, m, cero);
            } else gesto = null;
        }
        cuadro = requestAnimationFrame(mirar);
    };
    mirar();
    return { gesto: () => gesto, puntos: () => puntos, centrar: () => { van = 0; cero = [0, 0, 0]; }, cerrar: () => { cerrada = true; cancelAnimationFrame(cuadro); soltar(); video.srcObject = null; lector.close(); } };
}
