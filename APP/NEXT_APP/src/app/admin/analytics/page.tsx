import { requirePagePermission } from '@/lib/page-security'
import { hasPermission } from '@/lib/permission-check'
import { datosVisitas } from './datos'
import AnalyticsPageClient from './client'
import { Ahora } from '@/modules/admin/visitas/Ahora'
import { ahoraEnElSitio, nombresHerramientas } from '@/modules/admin/visitas/datos'

export const dynamic = 'force-dynamic'

export default async function AnalyticsPage() {
    const session = await requirePagePermission('analytics.view')
    // Los 7 días iniciales llegan con la página; los otros rangos se piden a /api/analytics.
    const verPropuestas = await hasPermission(session.user.id, session.user.role, 'quotations.view')
    const [inicial, ahora, herramientas] = await Promise.all([datosVisitas(7, session.user.id, verPropuestas), ahoraEnElSitio(), nombresHerramientas()])

    return <AnalyticsPageClient inicial={inicial}><Ahora inicial={ahora} herramientas={[...herramientas]} /></AnalyticsPageClient>
}
