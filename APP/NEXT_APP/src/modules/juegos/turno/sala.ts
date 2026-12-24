import { C, crearKit, emite, Pose, type Kit } from "@/modules/barrio/kit";
import { crearMotorBarrio, MAX_PIEZAS, type Vista as Camara } from "@/modules/barrio/motor";
import type { Vista } from "./mundo";

/** La sala de «Turno de noche»: dos racks, un escritorio y alguien de turno. Las luces dicen lo mismo que la consola. */
export interface EstadoSala { vista: Vista; /** Nada pendiente: sin esto, el rack de la derecha está en rojo. */ bien: boolean; /** Cuánto del disco está usado, de 0 a 1. */ disco: number; hora: number; /** Sube al escribir y baja solo. */ teclea: number }
const { sin, PI, max } = Math, LEJOS = -40, luz = (c: number) => emite(c, 1), ROJO = 0xff5a4a, muro = 0x31466f, metal = 0x1c2740;

export function modelarSala(k: Kit, e: EstadoSala) {
    const bien = () => e.bien, ver = (si: () => boolean) => (p: Pose) => { if (!si()) p.mueve(0, LEJOS, 0); };
    k.tablero([[-3.3, -2.8], [3.3, -2.8], [3.3, 2.8], [-3.3, 2.8]], 0, 0x3a4d70);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) k.caja(-2.72 + i * 1.09, 0.012, -2.2 + j * 1.1, 1.05, 0.024, 1.06, (i + j) % 2 ? 0x485d84 : 0x425679);
    k.caja(0, 1.62, -2.74, 6.6, 3.24, 0.12, muro); k.caja(-3.24, 1.62, 0, 0.12, 3.24, 5.6, 0x2b3e64); k.caja(0, 0.1, -2.66, 6.5, 0.2, 0.05, C.tinta); k.caja(-3.16, 0.1, 0, 0.05, 0.2, 5.5, C.tinta);
    // La ventana: la ciudad a esa hora.
    k.caja(1.55, 1.98, -2.68, 2.1, 1.5, 0.08, C.piedra); k.paño(1.55, 1.98, -2.63, 1.92, 1.32, luz(0x142447)); k.sinSombra(() => {
        k.bola(2.12, 2.36, -2.6, 0.15, 0.15, 0.03, luz(0xfff1cf), 12, 6); for (let i = 0; i < 9; i++) { const h = 0.28 + k.azar() * 0.52; k.paño(0.72 + i * 0.208, 1.34 + h / 2, -2.615, 0.19, h, luz(i % 2 ? 0x1f3767 : 0x274278)); for (let j = 0; j < 3; j++) if (k.azar() > 0.35) k.paño(0.68 + i * 0.208 + j * 0.05, 1.42 + k.azar() * (h - 0.16), -2.605, 0.028, 0.04, luz(C.miel)); }
        for (let i = 0; i < 12; i++) k.paño(0.7 + k.azar() * 1.2, 2.2 + k.azar() * 0.38, -2.61, 0.014, 0.014, luz(0xdfe9ff));
    }); k.caja(1.55, 1.98, -2.6, 0.05, 1.32, 0.03, C.piedra); k.caja(1.55, 1.98, -2.6, 1.92, 0.05, 0.03, C.piedra);
    // Los racks.
    for (const [r, x] of [[0, -2.25], [1, -1.0]] as const) {
        k.sombra(x, -1.95, 0.75, 0.62, 0.6, 0.03, 1); k.caja(x, 1.28, -2.02, 1.12, 2.5, 1.0, metal, 0.03); k.caja(x, 1.28, -1.53, 0.98, 2.34, 0.05, 0x0d1426);
        for (let i = 0; i < 9; i++) { const y = 0.29 + i * 0.246; k.caja(x, y, -1.5, 0.94, 0.2, 0.06, i % 3 === 1 ? 0x33466d : 0x283a5f, 0.012); for (let j = 0; j < 7; j++) k.caja(x - 0.12 + j * 0.068, y, -1.465, 0.03, 0.11, 0.012, 0x131c33); k.caja(x + 0.42, y, -1.465, 0.03, 0.13, 0.03, 0x7e90b4); }
        k.pieza(`leds-${r}`, () => k.sinSombra(() => { for (let i = 0; i < 9; i++) if (r === 0 || i !== 4) k.bola(x - 0.37, 0.29 + i * 0.246, -1.455, 0.034, 0.034, 0.02, luz(C.menta), 7, 4); }), { mueve: (p, _f, t) => { ver(() => r === 0 || bien())(p); p.enciende(-0.35 + 0.35 * sin(t * (r ? 5.1 : 3.7) + r)); } });
        k.pieza(`leds-b-${r}`, () => k.sinSombra(() => { for (let i = 0; i < 9; i++) if ((i * 7 + r) % 3) k.bola(x - 0.28, 0.29 + i * 0.246, -1.455, 0.026, 0.026, 0.02, luz(0xffc35c), 7, 4); }), { mueve: (p, _f, t) => { const rapido = e.vista === "lento" ? 16 : 6; if (sin(t * rapido + r * 2) + sin(t * rapido * 0.61) < -0.2) p.mueve(0, LEJOS, 0); } });
    }
    k.pieza("alarma", () => k.sinSombra(() => { for (let i = 0; i < 9; i++) if (i !== 4) k.bola(-1.37, 0.29 + i * 0.246, -1.45, 0.042, 0.042, 0.024, luz(ROJO), 7, 4); }), { mueve: (p, _f, t) => { ver(() => !bien())(p); p.enciende(-0.3 + 0.3 * sin(t * 6)); } });
    // El disco: una barra que sube, verde o roja.
    k.caja(-0.28, 1.28, -1.46, 0.13, 1.5, 0.05, 0x0a1020); for (const [id, c, si] of [["disco", C.menta, () => e.disco < 0.95], ["disco-lleno", ROJO, () => e.disco >= 0.95]] as const) k.pieza(id, () => k.sinSombra(() => k.caja(-0.28, 1.28, -1.42, 0.08, 1.42, 0.03, luz(c))), { mueve: (p) => { p.alto(max(0.04, e.disco), 0.57); ver(si)(p); } });
    for (const [a, b] of [[-2.25, -1.0], [-1.0, 0.9]] as const) k.cable([a, 2.54, -2.2], [b, b > 0 ? 0.8 : 2.54, -2.35], 0.16, 0.022, 0x5eb9c9);
    // El reloj de la pared, con la hora del turno.
    k.local([-3.15, 2.35, 0.9], [0, 0, -1], [0, 1, 0], [1, 0, 0], () => { k.tubo([0, 0, 0], [0, 0, 0.07], 0.36, C.piedra, 20); k.tubo([0, 0, 0.07], [0, 0, 0.075], 0.31, luz(0xfdf5e2), 20); for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; k.paño(sin(a) * 0.26, Math.cos(a) * 0.26, 0.079, 0.028, 0.028, C.tinta); } });
    for (const [id, l, w, a] of [["horas", 0.16, 0.034, () => (e.hora / 720) * 2 * PI], ["minutos", 0.24, 0.022, () => (e.hora / 60) * 2 * PI]] as const) k.pieza(id, () => k.sinSombra(() => k.caja(-3.055, 2.35 + l / 2, 0.9, 0.012, l, w, C.tinta)), { mueve: (p) => p.gira("x", -a(), [-3.055, 2.35, 0.9]) });
    // El escritorio.
    k.sombra(1.55, -0.25, 1.35, 0.7, 0.5, 0.03, 1); k.caja(1.55, 0.78, -0.3, 2.3, 0.08, 1.02, C.maderaClara, 0.02); for (const x of [0.5, 2.6]) for (const z of [-0.72, 0.12]) k.caja(x, 0.39, z, 0.08, 0.76, 0.08, C.tinta);
    k.caja(1.45, 0.84, -0.5, 0.42, 0.03, 0.26, metal); k.caja(1.45, 0.96, -0.55, 0.07, 0.26, 0.05, metal); k.caja(1.45, 1.35, -0.52, 1.2, 0.74, 0.06, metal, 0.02); k.caja(1.42, 0.83, 0.0, 0.66, 0.025, 0.22, 0x223050, 0.01);
    for (const [id, c, si] of [["pantalla", 0x0f3a3c, bien], ["pantalla-mal", 0x43201f, () => !bien()]] as const) k.pieza(id, () => k.sinSombra(() => { k.paño(1.45, 1.35, -0.483, 1.12, 0.66, luz(c)); for (let i = 0; i < 7; i++) { const w = 0.24 + k.azar() * 0.6; k.paño(0.95 + w / 2, 1.6 - i * 0.082, -0.476, w, 0.03, luz(id === "pantalla" ? C.menta : 0xff9a86)); } }), { mueve: ver(si) });
    k.pieza("cursor", () => k.sinSombra(() => k.paño(1.0, 1.02 + 0.03, -0.474, 0.05, 0.045, luz(0xffffff))), { mueve: (p, _f, t) => { if (t && sin(t * 7) < 0) p.mueve(0, LEJOS, 0); } });
    k.cil(2.35, 0.92, -0.05, 0.075, 0.19, C.teja, 10, 0.085); k.tubo([0.72, 0.82, -0.55], [0.72, 1.2, -0.62], 0.025, C.oro, 6); k.tubo([0.72, 1.2, -0.62], [0.86, 1.32, -0.4], 0.025, C.oro, 6); k.tubo([0.86, 1.34, -0.4], [0.9, 1.2, -0.33], 0.05, C.oro, 9, 0.14); k.sinSombra(() => { k.bola(0.9, 1.2, -0.33, 0.09, 0.05, 0.09, luz(0xffe2a6), 8, 4); k.brillo(0.9, 1.16, -0.3, 1.1, C.miel, 0.5, false); });
    k.caja(2.2, 0.84, -0.5, 0.36, 0.05, 0.28, C.rojo); k.caja(2.22, 0.885, -0.5, 0.32, 0.04, 0.26, C.crema);
    // Quien está de turno, de espaldas y frente a la pantalla.
    k.persona(1.42, 0.86, PI, { ropa: 0x1f8f86, pantalon: 0x22304f, pelo: 0x2a1d18, brazos: null, sentada: true, escala: 1.06 }); k.cil(1.42, 0.25, 0.88, 0.05, 0.42, C.negro); k.cil(1.42, 0.05, 0.88, 0.3, 0.05, C.negro, 9); k.caja(1.42, 0.45, 0.88, 0.5, 0.08, 0.48, C.tinta, 0.03); k.caja(1.42, 0.86, 1.13, 0.46, 0.52, 0.07, C.tinta, 0.03); k.cil(1.42, 0.62, 1.12, 0.03, 0.4, C.negro);
    for (const s of [-1, 1]) k.pieza(s < 0 ? "mano-i" : "mano-d", () => { k.tubo([1.42 + s * 0.2, 1.02, 0.84], [1.42 + s * 0.25, 0.92, 0.46], 0.062, 0x1f8f86, 6); k.tubo([1.42 + s * 0.25, 0.92, 0.46], [1.42 + s * 0.13, 0.9, 0.12], 0.05, 0xd9a07a, 6); k.bola(1.42 + s * 0.13, 0.895, 0.1, 0.062, 0.045, 0.075, 0xd9a07a, 6, 4); }, { mueve: (p, _f, t) => p.gira("x", e.teclea * 0.09 * max(0, sin(t * 26 + (s > 0 ? PI : 0))), [1.42, 1.02, 0.84]) });
    // El quiltro duerme al lado del rack, donde está tibio.
    k.sombra(-1.35, 0.75, 0.62, 0.44, 0.6, 0.03); k.pieza("quiltro", () => k.bola(-1.35, 0.2, 0.75, 0.42, 0.19, 0.28, 0xc98a4b, 10, 6), { mueve: (p, _f, t) => p.alto(1 + 0.05 * sin(t * 1.7), 0.02) }); k.bola(-0.93, 0.15, 0.95, 0.17, 0.13, 0.15, 0xd79a5b, 9, 5); k.bola(-0.8, 0.12, 1.02, 0.08, 0.065, 0.075, 0xf0d2a4, 7, 4); k.bola(-0.73, 0.14, 1.055, 0.024, 0.02, 0.022, C.negro, 6, 4); for (const s of [-1, 1]) k.bola(-1.0 + s * 0.02, 0.23, 0.95 + s * 0.12, 0.06, 0.035, 0.05, 0x8a5a2e, 6, 4); k.tubo([-1.72, 0.13, 0.86], [-1.45, 0.08, 1.08], 0.05, 0xb97a3e, 6, 0.03); k.bola(-1.05, 0.06, 1.05, 0.13, 0.05, 0.06, 0xf0d2a4, 6, 4);
    k.lampara(0.95, 1.2, -0.1, 2.4, C.miel, 0.9, 1); k.lampara(-1.6, 1.3, -0.8, 2.3, C.menta, 0.42, 1); k.lampara(1.45, 1.35, 0.1, 1.6, 0x9fd8ff, 0.5, 1); k.lampara(1.5, 2.6, -1.9, 2.2, 0x9db7ff, 0.35, 1);
    k.charco(0.95, 0.4, 1.7, 1.2, C.miel, 0.2, 0.03, false); k.charco(-1.6, -0.9, 1.6, 0.8, C.menta, 0.16, 0.03, false);
}

export function crearSala(lienzo: HTMLCanvasElement, e: EstadoSala, { modesto, anima }: { modesto: boolean; anima: () => boolean }) {
    const motor = crearMotorBarrio(lienzo, { modesto }), k = crearKit({ modesto }), pose = new Pose(); modelarSala(k, e);
    const obra = motor.preparar(k.terminar()), v: Camara = { ancho: 1, alto: 1, dpr: 1, giro: 0, elevacion: -0.1, noche: 0.72, poses: new Float32Array(MAX_PIEZAS * 12), extra: new Float32Array(MAX_PIEZAS * 2), segundos: 0 }; v.poses.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
    let cuadro = 0, antes = 0, t = 0, ve = true, fin = false;
    function dibujar() { const q = !anima(); for (const p of obra.piezas) { pose.nueva(); p.mueve?.(pose, 0, q ? 0 : t); v.poses.set(pose.m, p.indice * 12); v.extra[p.indice * 2] = pose.brillo; } v.segundos = q ? 0 : t; v.giro = q ? 0 : 0.07 * sin(t * 0.22); motor.pintar(obra, v); }
    function paso(ahora: number) { cuadro = 0; if (fin || motor.perdido()) return; const dt = (ahora - antes) / 1000; if (!antes || dt > (modesto ? 0.045 : 0.03)) { if (antes) { t += Math.min(0.1, dt); e.teclea = max(0, e.teclea - dt * 3); } antes = ahora; dibujar(); } if (anima()) pedir(); }
    function pedir() { if (!cuadro && ve && !fin) cuadro = requestAnimationFrame(paso); }
    return {
        medir(ancho: number, alto: number, dpr: number) { if (ancho < 2 || alto < 2) return; v.ancho = ancho; v.alto = alto; v.dpr = dpr; pedir(); }, cambia() { antes = 0; pedir(); },
        ve(si: boolean) { ve = si; antes = 0; if (si) pedir(); else { cancelAnimationFrame(cuadro); cuadro = 0; } }, cerrar() { fin = true; cancelAnimationFrame(cuadro); obra.soltar(); motor.gl.getExtension("WEBGL_lose_context")?.loseContext(); },
    };
}
export type Sala = ReturnType<typeof crearSala>;
