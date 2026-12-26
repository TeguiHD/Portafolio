import { sanitizeInput } from '@/lib/security'
import type { SecurityAlert } from '@/lib/security-alerts'

/** El correo de un aviso de seguridad, o null si no hay a quién mandarlo. Lo que escribió el visitante (ruta, detalles) va como texto. */
export function correoDeAviso(aviso: SecurityAlert, destinatario: string | undefined): { to: string; subject: string; body: string } | null {
    const to = destinatario?.trim()
    if (!to) return null
    const filas: [string, string | undefined][] = [
        ['Tipo', aviso.type], ['Gravedad', aviso.severity], ['Fecha', aviso.timestamp.toISOString()],
        ['IP', aviso.sourceIP], ['Usuario', aviso.userId], ['Ruta', aviso.requestPath],
    ]
    return {
        to,
        subject: `[${aviso.severity.toUpperCase()}] ${aviso.title}`,
        body: [
            `<h2>${sanitizeInput(aviso.title)}</h2>`,
            `<p>${sanitizeInput(aviso.description)}</p>`,
            `<ul>${filas.map(([nombre, valor]) => (valor ? `<li><strong>${nombre}:</strong> ${sanitizeInput(valor)}</li>` : '')).join('')}</ul>`,
            `<pre>${sanitizeInput(JSON.stringify(aviso.details, null, 2))}</pre>`,
        ].join('\n'),
    }
}
