import { requirePagePermission } from '@/lib/page-security'
import { herramientasConUso } from '@/modules/admin/herramientas/datos.server'
import ToolsPageClient from './client'

export const dynamic = 'force-dynamic'

export default async function ToolsPage() {
    // Server-side permission validation
    await requirePagePermission('tools.view')

    return <ToolsPageClient inicial={await herramientasConUso()} />
}
