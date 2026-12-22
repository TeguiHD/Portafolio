import { requirePagePermission } from '@/lib/page-security'
import { pushConfigurado } from '@/lib/push'
import { equiposDe } from '@/services/avisos-panel'
import NotificationsPageClient from './client'
import { EquiposAviso } from './EquiposAviso'

export const dynamic = 'force-dynamic'

export default async function NotificationsPage() {
    // Server-side permission validation
    const session = await requirePagePermission('notifications.view')
    const equipos = await equiposDe(session.user.id).catch(() => [])

    return (
        <NotificationsPageClient>
            <EquiposAviso equipos={equipos} configurado={pushConfigurado()} />
        </NotificationsPageClient>
    )
}
