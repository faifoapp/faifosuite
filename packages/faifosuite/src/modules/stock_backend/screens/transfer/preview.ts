import type { ServeContext } from '@faifoapp/ketjs'
import type { AnyRow, Req } from '../../../backend/screen.ts'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { localizeGeneratedRecords } from '../../generated-names.ts'
import { readNamed } from '../page-route.ts'

/**
 * The read-only fields a transfer's page shows first. Its runtime then reads the context, which carries
 * the permissions, before it enables a command.
 */
export const transferPreview = async (ctx: ServeContext, url: URL, req: Req, picking: AnyRow) => {
  const language = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
  const translate = ctx.translate(language)
  const [manifest, places] = await Promise.all([
    ctx.live(req),
    readNamed(ctx, url, req, 'stock.listLocations'),
  ])
  const project = (row: AnyRow, keys: readonly string[]) =>
    Object.fromEntries(keys.filter((key) => key in row).map((key) => [key, row[key]]))
  const locations = places
    .filter(({ id }) => id === picking.locationId || id === picking.locationDestId)
    .map((row) => project(row, ['id', 'name']))
  const locationKeys = ['locationId', 'locationDestId'].filter((key) =>
    locations.some(({ id }) => id === picking[key]),
  )
  const pickingTypes = localizeGeneratedRecords(
    translate,
    picking.pickingTypeName ? [{ id: picking.pickingTypeId, name: picking.pickingTypeName }] : [],
    'pickingType',
  )
  return {
    data: {
      language,
      record: {
        ...project(picking, [
          'name',
          'state',
          'pickingTypeCode',
          'pickingTypeName',
          'pickingTypeId',
          ...locationKeys,
          'partnerId',
          'partnerName',
          'partnerRole',
          'reserves',
          'priority',
        ]),
        moves: ((picking.moves ?? []) as AnyRow[]).map((move) => ({
          ...project(move, ['id', 'name', 'state', 'productUomQty']),
          lines: ((move.lines ?? []) as AnyRow[]).map((line) =>
            project(line, ['quantity', 'picked', 'receiptLotNumber']),
          ),
        })),
      },
      kind: picking.pickingTypeCode ?? null,
      choices: { locations, pickingTypes },
      permissions: {},
      draftId: '',
    },
    messages: {
      ...Object.fromEntries(
        Object.entries(manifest.messages?.[language] ?? {}).filter(([key]) =>
          key.startsWith('stock_backend.'),
        ),
      ),
      ...USER_RECORD_LABELS[language],
    },
  }
}
