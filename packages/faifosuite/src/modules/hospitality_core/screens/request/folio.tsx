import type { Route, ServeContext } from '@faifoapp/ketjs'
import type { FolioRow } from '../shared/folio.tsx'
import { text } from '@faifoapp/ketjs'
import { propertyTimezone } from './common.tsx'
import { loadFolioFinancialWorkspace } from '../../../hospitality_billing/screens/folio-workspace.tsx'
import { hospitalityAdminPage as adminPage } from '../hospitality-admin-page.tsx'
import { folioDetailScreen } from '../folio-detail.tsx'
import { randomUUID } from 'node:crypto'

export const renderFolioDetail = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  id: string,
  errors: readonly string[] = [],
  draft: Record<string, string | undefined> = {},
) => {
  const folio = (await ctx.call('hospitality_core.getFolio', { id }, url, req)) as FolioRow | null
  if (!folio) return text('Not found', { status: 404 })
  const timezone = await propertyTimezone(ctx, folio.propertyId, url, req)
  const canAdjust = await ctx.allows('hospitality_core.adjustCharge', url, req)
  const profile = (await ctx.allows('hospitality_core.getPropertyProfile', url, req))
    ? ((await ctx.call('hospitality_core.getPropertyProfile', { id: folio.propertyId }, url, req)) as {
        property: { businessDate?: string } | null
      })
    : null
  const correction = { allowed: canAdjust, businessDate: profile?.property?.businessDate ?? '', draft }
  const financial = await loadFolioFinancialWorkspace(ctx, url, req, folio, errors, draft)
  const lang = ctx.localeOf(url, req)
  const _ = ctx.translate(lang)
  return adminPage(ctx, url, req, {
    title: _('hospitality_core.folio.detail.title', { code: folio.code }),
    translate: false,
    body: (_, frame) =>
      folioDetailScreen(
        _,
        folio,
        lang,
        timezone,
        frame,
        randomUUID(),
        url.searchParams.get('status'),
        errors,
        financial,
        url.pathname + url.search,
        correction,
      ),
  })
}
