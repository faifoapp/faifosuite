import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { relationControl, relationLabels } from '../../../backend/relation-select.ts'
import { hospitalityScopeQuery } from '../scoped-href.ts'

/** One guest among all of them, searched on the server for a booking or a stay this reader may see. */
export const guestPicker = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  _: Translator,
  field: {
    id: string
    label: string
    of: { reservationId: string } | { stayId: string }
    /** The guest already there; a field without one may stay empty. */
    value?: string
  },
): Promise<JSXChild> => {
  const listFunction = 'hospitality_core.lookupReservationGuests'
  if (!(await ctx.allows(listFunction, url, req))) return undefined
  const { id, label, of, value } = field
  const chosen = value
    ? ((await ctx.call(listFunction, { ...of, id: value, limit: 1 }, url, req)) as Array<{
        id: string
        name: string
      }>)
    : []
  return relationControl(ctx, url, req, id, {
    name: 'partnerId',
    ariaLabel: label,
    required: value !== undefined,
    value: chosen[0]?.id ?? '',
    options: chosen.map((row) => ({ value: row.id, label: row.name })),
    labels: relationLabels(_, label),
    manager: {
      listFunction,
      listInput: of,
      searchInDropdown: true,
      requestQuery: hospitalityScopeQuery(url),
      limit: 20,
      resolveParam: 'id',
      idField: 'id',
      labelField: 'name',
    },
  })
}
