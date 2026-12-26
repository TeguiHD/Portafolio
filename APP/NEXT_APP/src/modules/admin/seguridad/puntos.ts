/** La revisión de la cuenta, sin interfaz ni base: de los datos salen los puntos, primero lo que falta. */
export interface Datos {
    llaves: number; dosPasos: boolean; otrasSesiones: number; /** Cuentas con acceso al panel que aún no activan los dos pasos. */ sinDosPasos: number; /** El panel los exige a todas las cuentas. */ exigidos: boolean;
    /** El último respaldo de la base; null si no se encontró, undefined si quien mira no administra el servidor. */
    respaldo: Date | null | undefined; ahora: number;
}
export interface Punto { id: string; bien: boolean; titulo: string; detalle: string; href?: string; accion?: string }

const HORA = 3_600_000, plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function revisar(d: Datos): Punto[] {
    const horas = d.respaldo ? (d.ahora - d.respaldo.getTime()) / HORA : Infinity;
    const l: Punto[] = [
        d.llaves ? { id: "llave", bien: true, titulo: "Llave de acceso.", detalle: `Tienes ${plural(d.llaves, "registrada", "registradas")}: entras con la huella o el rostro y no te la pueden robar con una página falsa.` }
            : { id: "llave", bien: false, titulo: "Registra una llave de acceso.", detalle: "Entras con la huella o el rostro, sin escribir la clave, y una página falsa no la puede robar.", href: "/admin/profile#seguridad", accion: "Registrar" },
        { id: "dos-pasos", bien: d.dosPasos, titulo: "Verificación en dos pasos.", detalle: d.dosPasos ? "Activa." : "Es opcional, pero sin ella basta con saber tu clave.", ...(d.dosPasos ? {} : { href: "/admin/profile#seguridad", accion: "Activar" }) },
        d.otrasSesiones ? { id: "sesiones", bien: false, titulo: `Tienes ${plural(d.otrasSesiones, "sesión abierta", "sesiones abiertas")} en otra parte.`, detalle: "Si no la reconoces o ya no la usas, ciérrala.", href: "/admin/profile#sesiones", accion: "Ver sesiones" }
            : { id: "sesiones", bien: true, titulo: "Sesiones.", detalle: "Solo está abierta esta." },
    ];
    if (d.sinDosPasos) l.push({ id: "otros", bien: false, titulo: `${plural(d.sinDosPasos, "cuenta del panel", "cuentas del panel")} sin verificación en dos pasos.`, detalle: d.exigidos ? "Hasta activarla solo pueden abrir su perfil. Conviene suspender las que no se usan." : "Entran solo con su contraseña. Puedes exigirla aquí abajo, o suspender las cuentas que no se usan.", href: "/admin/users", accion: "Ver usuarios" });
    if (d.respaldo !== undefined) l.push(horas <= 36 ? { id: "respaldo", bien: true, titulo: "Respaldo de la base.", detalle: horas < 1 ? "Hecho hace menos de una hora." : `Hecho hace ${plural(Math.round(horas), "hora", "horas")}.` }
        : { id: "respaldo", bien: false, titulo: d.respaldo ? "El respaldo de la base está atrasado." : "No se encontró un respaldo de la base.", detalle: d.respaldo ? `El último es de hace ${plural(Math.round(horas / 24), "día", "días")}.` : "Revisa la tarea que lo hace cada día.", href: "/admin/servidor", accion: "Ver el servidor" });
    return l.sort((a, b) => Number(a.bien) - Number(b.bien));
}
