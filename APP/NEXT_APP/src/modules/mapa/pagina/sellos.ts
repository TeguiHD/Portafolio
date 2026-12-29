/**
 * Los nombres ya escritos. Cada uno se escribe una sola vez, derecho, en una hoja aparte, y de ahí se estampa girado donde toque.
 *
 * Escribir texto girado obliga al navegador a formar cada letra de nuevo para cada ángulo, y en una ciudad cada calle tiene el suyo: era lo más
 * caro del mapa. Estampado cuesta casi nada, así que al acercar los nombres mantienen su tamaño y aparecen de a poco en vez de saltar.
 */
import { SERVICIO } from "../clases";
import type { Puesto } from "../rotulos";
import type { Colores } from "./fondo";
import { ICONO, LETRAS, type Regla } from "./letras";

interface Sello { x: number; y: number; w: number; h: number; t: HTMLCanvasElement }
/** Ancho de una hoja en píxeles reales, y su alto según el tamaño de la pantalla: caben un par de cientos de nombres, varias veces los que se ven. */
const ANCHO = 2048, ALTO = 1024, BLANCO = "#fff";
/** Cuántos se escriben como mucho en un cuadro. Los demás aparecen en el siguiente. */
const POR_CUADRO = 9;
const FIGURAS: Readonly<Record<number, readonly [fondo: string, trazo: string, linea: boolean]>> = {
    [SERVICIO.hospital]: ["#1c62b8", "M5.5 4.5v9M12.5 4.5v9M5.5 9h7", true],
    [SERVICIO.bomberos]: ["#b3261e", "M9 3.8c.4 2.2 3.7 3.6 3.7 6.7a3.7 3.7 0 0 1-7.4 0c0-1.5.8-2.4 1.5-3.1.2 1 .7 1.5 1.2 1.7C7.8 7.3 8 5.3 9 3.8z", false],
    [SERVICIO.policia]: ["#2b6b3f", "M9 3.8l4.7 1.7v3.6c0 2.7-1.9 4.4-4.7 5.3-2.8-.9-4.7-2.6-4.7-5.3V5.5z", false],
    [SERVICIO.estacion]: ["#4a5670", "M6 4h6a1.2 1.2 0 0 1 1.2 1.2v5.3a1.2 1.2 0 0 1-1.2 1.2H6a1.2 1.2 0 0 1-1.2-1.2V5.2A1.2 1.2 0 0 1 6 4zM5 8.6h8M6.3 11.8 5 14M11.7 11.8 13 14", true],
};

/** Una hoja que se llena por renglones. */
class Cuaderno {
    readonly t = document.createElement("canvas");
    readonly c = this.t.getContext("2d")!;
    readonly hechos = new Map<string, Sello>();
    private x = 0; private y = 0; private alto = 0;
    mide(alto: number): void { this.t.width = ANCHO; this.t.height = alto; this.vacia(); }
    /** Darle tamaño a la hoja ya la deja en blanco: borrarla otra vez costaba 30 ms en un teléfono. */
    private vacia(): void { this.hechos.clear(); this.x = this.y = this.alto = 0; }
    limpia(): void { this.vacia(); this.c.setTransform(1, 0, 0, 1, 0, 0); this.c.clearRect(0, 0, ANCHO, this.t.height); }
    /** Aparta lugar. Null si no queda. Un píxel libre entre sellos: al girarlos, el vecino asomaría por el borde. */
    aparta(clave: string, w: number, h: number): Sello | null {
        if (this.x + w > ANCHO) { this.x = 0; this.y += this.alto; this.alto = 0; }
        if (this.y + h > this.t.height) return null;
        const s: Sello = { x: this.x, y: this.y, w, h, t: this.t };
        this.x += w + 1; this.alto = Math.max(this.alto, h + 1);
        this.hechos.set(clave, s);
        return s;
    }
}

export class Sellos {
    private esta = new Cuaderno(); private otra = new Cuaderno();
    private cupo = 0;
    constructor(private readonly regla: Regla, private readonly col: Colores) {}
    mide(w: number, h: number): void { for (const q of [this.esta, this.otra]) q.mide(w * h > 500_000 ? 2 * ALTO : ALTO); }
    olvida(): void { this.esta.limpia(); this.otra.limpia(); }
    cuadro(): void { this.cupo = POR_CUADRO; }

    /** Busca el sello, o lo hace si queda cupo: `w` × `h` en píxeles de pantalla, a `escala` por píxel. */
    private sello(clave: string, w: number, h: number, escala: number, dibuja: (c: CanvasRenderingContext2D) => void): Sello | null {
        const ya = this.esta.hechos.get(clave);
        if (ya) return ya;
        const antes = this.otra.hechos.get(clave);
        if (!antes && this.cupo <= 0) return null;
        const W = Math.min(ANCHO, Math.ceil(w * escala)), H = Math.ceil(h * escala);
        let s = this.esta.aparta(clave, W, H);
        // Se llenó: sigue en la otra, y lo que todavía se ve se copia de esta en vez de escribirse de nuevo.
        if (!s) { [this.esta, this.otra] = [this.otra, this.esta]; this.esta.limpia(); s = this.esta.aparta(clave, W, H)!; return this.hace(s, this.otra.hechos.get(clave), escala, dibuja); }
        return this.hace(s, antes, escala, dibuja);
    }
    private hace(s: Sello, antes: Sello | undefined, escala: number, dibuja: (c: CanvasRenderingContext2D) => void): Sello {
        const { c } = this.esta;
        c.save();
        if (antes) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(antes.t, antes.x, antes.y, antes.w, antes.h, s.x, s.y, s.w, s.h); c.restore(); return s; }
        this.cupo--;
        c.setTransform(escala, 0, 0, escala, s.x + s.w / 2, s.y + s.h / 2);
        c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
        dibuja(c);
        c.restore();
        return s;
    }
    private texto(t: string, e: string, ancho: number, escala: number, parte: "todo" | "halo" | "letra" = "todo"): Sello | null {
        const l = LETRAS[e]!, borde = l.halo + 2;
        return this.sello(`${parte}${escala}${e}\u0001${t}`, ancho + 2 * borde, l.alto + 2 * borde, escala, (c) => {
            c.font = this.regla.fuente(e);
            if (parte !== "letra") { c.lineWidth = l.halo; c.strokeStyle = l.tinta === "rio" ? this.col.mar : this.col.tierra; c.strokeText(t, 0, 0.5); }
            if (parte !== "halo") { c.fillStyle = this.col[l.tinta]; c.fillText(t, 0, 0.5); }
        });
    }
    private icono(k: number, escala: number): Sello | null {
        return this.sello(`icono${escala}${k}`, ICONO + 4, ICONO + 4, escala, (c) => {
            const [fondo, trazo, linea] = FIGURAS[k]!, p = new Path2D(trazo);
            c.translate(-ICONO / 2, -ICONO / 2);
            c.beginPath(); c.roundRect(0, 0, ICONO, ICONO, 4); c.lineWidth = 2; c.strokeStyle = this.col.tierra; c.stroke(); c.fillStyle = fondo; c.fill();
            if (linea) { c.lineWidth = k === SERVICIO.hospital ? 2.2 : 1.5; c.lineCap = "round"; c.strokeStyle = BLANCO; c.stroke(p); } else { c.fillStyle = BLANCO; c.fill(p); }
        });
    }
    private ruta(t: string, ancho: number, escala: number): Sello | null {
        return this.sello(`ruta${escala}${t}`, ancho + 12, 20, escala, (c) => {
            c.beginPath(); c.roundRect(-ancho / 2 - 4, -8, ancho + 8, 16, 3); c.fillStyle = this.col.tierra; c.fill(); c.strokeStyle = this.col.nombre; c.lineWidth = 1.2; c.stroke();
            c.font = this.regla.fuente("ruta"); c.fillStyle = this.col.nombre; c.fillText(t, 0, 0.5);
        });
    }

    /**
     * Deja escrito lo que falte de un nombre, sin estamparlo. Se escriben todos y recién después se estampan: el navegador copia la hoja entera
     * cada vez que se lee después de haber escrito en ella, y nombre por nombre eran hasta nueve copias por cuadro.
     */
    escribe(p: Puesto, dpr: number): void {
        if (p.icono !== undefined) { if (FIGURAS[p.icono]) this.icono(p.icono, dpr); return; }
        if (p.e === "ruta") { this.ruta(p.t, p.ancho, dpr); return; }
        const doble = Math.max(2, dpr);
        if (!p.letras) { this.texto(p.t, p.e, p.ancho, p.giro ? doble : dpr); return; }
        for (const q of p.letras) if (q.t !== " ") { const a = this.regla.ancho(q.t, p.e); this.texto(q.t, p.e, a, doble, "halo"); this.texto(q.t, p.e, a, doble, "letra"); }
    }
    /**
     * Estampa un nombre con su centro en (x, y). Falso si en este cuadro ya no alcanzó a escribirse. Lo derecho va píxel a píxel; lo girado, desde
     * un sello al doble, para que no pierda nitidez.
     */
    pon(c: CanvasRenderingContext2D, p: Puesto, x: number, y: number, dpr: number): boolean {
        const estampa = (s: Sello | null, X: number, Y: number, giro: number, escala: number): boolean => {
            if (!s) return false;
            if (!giro) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(s.t, s.x, s.y, s.w, s.h, Math.round(X * dpr - s.w / 2), Math.round(Y * dpr - s.h / 2), s.w, s.h); return true; }
            const k = dpr / escala, a = Math.cos(giro) * k, b = Math.sin(giro) * k;
            c.setTransform(a, b, -b, a, X * dpr, Y * dpr); c.drawImage(s.t, s.x, s.y, s.w, s.h, -s.w / 2, -s.h / 2, s.w, s.h);
            return true;
        };
        if (p.icono !== undefined) return !FIGURAS[p.icono] || estampa(this.icono(p.icono, dpr), x, y, 0, dpr);
        if (p.e === "ruta") return estampa(this.ruta(p.t, p.ancho, dpr), x, y, 0, dpr);
        const doble = Math.max(2, dpr), escala = p.giro ? doble : dpr;
        if (!p.letras) return estampa(this.texto(p.t, p.e, p.ancho, escala), x, y, p.giro, escala);
        // Letra por letra: primero todos los contornos, para que el de una no tape a la anterior. O están todas o no va ninguna.
        const l = p.letras.filter((q) => q.t !== " ").map((q) => { const a = this.regla.ancho(q.t, p.e); return { q, halo: this.texto(q.t, p.e, a, doble, "halo"), letra: this.texto(q.t, p.e, a, doble, "letra") }; });
        if (l.some((s) => !s.halo || !s.letra)) return false;
        for (const parte of ["halo", "letra"] as const) for (const s of l) estampa(s[parte], x + s.q.x - p.x, y + s.q.y - p.y, s.q.giro || 1e-9, doble);
        return true;
    }
}
