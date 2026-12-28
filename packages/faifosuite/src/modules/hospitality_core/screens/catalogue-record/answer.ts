import type { Route, ServeContext } from '@faifoapp/ketjs'
import { catalogueRecords } from '../../records/config.ts'
import { hospitalityRecordPage } from '../hospitality-admin-page.tsx'
import { loadCatalogueRecordContext } from '../catalogue-record-context.ts'
import { hospitalityRecordBack, hospitalityScopedHref } from '../scoped-href.ts'

/** Page and modal share the same permission-checked context and record definition. */
export async function cataloguePageRequest(
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  id: string,
  kind: 'room' | 'roomType',
) {
  const config = catalogueRecords.find((item) => item.kind === kind)!
  const result = await loadCatalogueRecordContext(ctx, url, req, config, id)
  if (!('envelope' in result)) return result
  const envelope = result.envelope
  const title = String(envelope.data.record.name ?? envelope.data.record.code ?? id)
  const fallback = hospitalityScopedHref(
    url,
    `${config.collection}?property=${encodeURIComponent(String(envelope.data.record.propertyId))}`,
  )
  const island = await ctx.joint(url, req, `hospitality_core:${kind}.page`, {
    id,
    title,
    loading: envelope.messages['recordModal.loading'],
    back: hospitalityRecordBack(url.pathname + url.search, fallback),
    width: 'wide',
    envelope,
  })
  return hospitalityRecordPage(ctx, url, req, { title, island })
}
