import { randomUUID } from 'node:crypto'
import { text, type RouteResult, type ServeContext, type Translator } from '@faifoapp/ketjs'
import { markupOf } from '../../../../ui/markup-data.ts'
import { relationControl, relationLabels } from '../../../backend/relation-select.ts'
import { hospitalityScopeQuery } from '../scoped-href.ts'
import type { InventoryPage, InventoryWorkbench } from './data.ts'
import { wantsRulesDialog } from './paths.ts'

type Req = Parameters<ServeContext['call']>[3]

const validDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value

/** The property on screen: the one asked for, or the first the reader may see. */
const propertyOf = async (ctx: ServeContext, url: URL, req: Req, draft?: Record<string, string>) => {
  const asked = draft?.propertyId ?? url.searchParams.get('property')
  if (asked !== null && asked !== undefined) return asked
  const first = (await ctx.call(
    'hospitality_core.searchProperties',
    { page: 1, pageSize: 1, state: 'all' },
    url,
    req,
  )) as { rows: Array<{ id: string }> }
  return first.rows[0]?.id
}

/** A week of one property as its page data, or 404 when the reader has no such property. */
export async function readInventoryPage(
  ctx: ServeContext,
  url: URL,
  req: Req,
  held: Pick<InventoryPage, 'canChange' | 'canReconcile' | 'draft' | 'errors' | 'reconciliationErrors'>,
): Promise<{ refused: RouteResult } | { prepare: (_: Translator) => Promise<InventoryPage> }> {
  const propertyId = await propertyOf(ctx, url, req, held.draft)
  const from = url.searchParams.get('from') ?? ''
  const page = Number(url.searchParams.get('page'))
  const { record } = propertyId
    ? ((await ctx.call(
        'hospitality_core.getInventoryWorkbench',
        {
          propertyId,
          from: validDate(from) ? from : undefined,
          page: Number.isSafeInteger(page) ? page : 1,
        },
        url,
        req,
      )) as { record: InventoryWorkbench | null })
    : { record: null }
  if (propertyId && !record) return { refused: text('Not found', { status: 404 }) }

  const picker = async (
    name: string,
    fn: string,
    label: string,
    value: string,
    options: Array<{ value: string; label: string }>,
    _: Translator,
    listInput = {},
  ) =>
    markupOf(
      await relationControl(ctx, url, req, `inventory-${name}`, {
        name,
        ariaLabel: label,
        required: true,
        value,
        options,
        labels: relationLabels(_, label),
        manager: {
          listFunction: `hospitality_core.${fn}`,
          listInput,
          searchInDropdown: true,
          limit: 20,
          resolveParam: 'id',
          idField: 'id',
          labelField: 'name',
          requestQuery: hospitalityScopeQuery(url),
        },
      }),
    )

  return {
    prepare: async (_) => ({
      ...held,
      address: url.pathname + url.search,
      record,
      requestKeys: { change: randomUUID(), reconcile: randomUUID() },
      propertyControl: await picker(
        'property',
        'lookupProperties',
        _('hospitality_core.inventoryWorkbench.property'),
        record?.property.id ?? '',
        record ? [{ value: record.property.id, label: record.property.name }] : [],
        _,
      ),
      roomTypeControl:
        held.canChange && record && (held.draft || wantsRulesDialog(url))
          ? await picker(
              'roomTypeId',
              'lookupRoomTypes',
              _('hospitality_core.inventoryWorkbench.roomTypeId'),
              held.draft?.roomTypeId ?? url.searchParams.get('roomType') ?? record.roomTypes[0]?.id ?? '',
              record.roomTypes.map((type) => ({ value: type.id, label: type.name })),
              _,
              { propertyId: record.property.id },
            )
          : undefined,
    }),
  }
}
