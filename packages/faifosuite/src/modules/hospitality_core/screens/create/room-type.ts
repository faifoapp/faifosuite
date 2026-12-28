import { randomUUID } from 'node:crypto'
import { text, type Route, type RouteEntry, type ServeContext, type Translator } from '@faifoapp/ketjs'
import { readForm } from '../../../backend/forms.ts'
import { defaultRoomTypeValues, roomTypeFormValues, roomTypeInputErrors } from '../request/room-type.tsx'
import { operationErrors } from '../request/common.tsx'
import type { OperationResult } from '../request/common.tsx'
import { roomTypeFormData } from '../shared/room-type.tsx'
import type { PolicyRow } from '../shared/catalogue.tsx'
import type { PropertyRow } from '../shared/property.tsx'
import type { RoomTypeFormValues } from '../shared/room-type.tsx'
import { answerCreatePage, createLinks, createRefusal, openCreated } from './answer.ts'
import type { CreatePage } from './page.tsx'

const PATH = '/admin/hospitality/room-types'

export const newRoomTypePage = (
  _: Translator,
  values: RoomTypeFormValues,
  properties: PropertyRow[],
  policies: PolicyRow[],
  locale: string,
  url: URL,
  errors: readonly string[] = [],
): CreatePage => {
  const { action, back } = createLinks(url, locale, PATH, values.propertyId)
  const title = _('hospitality_core.roomType.create.title')
  return {
    title,
    section: { title, hint: _('hospitality_core.roomType.create.hint') },
    refused: createRefusal(_, errors),
    form: roomTypeFormData(
      _,
      values,
      properties,
      policies,
      locale,
      action,
      _('hospitality_core.roomType.action.create'),
      back,
      true,
      true,
      url.href,
    ),
  }
}

export const hospitalityRequestRoomTypesNew: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (!(await ctx.allows('hospitality_core.saveRoomType', url, req)))
      return text('Forbidden', { status: 403 })
    const lang = ctx.localeOf(url, req)
    const [properties, policies] = (await Promise.all([
      ctx.call('hospitality_core.listProperties', {}, url, req),
      ctx.call('hospitality_core.listCancellationPolicies', {}, url, req),
    ])) as [PropertyRow[], PolicyRow[]]
    const page = (values: RoomTypeFormValues, errors?: readonly string[]) =>
      answerCreatePage(ctx, url, req, 'hospitality_core.roomType.create.title', (_) =>
        newRoomTypePage(_, values, properties, policies, lang, url, errors),
      )
    if (req.method === 'GET') {
      const asked = url.searchParams.get('property')?.trim()
      const property = properties.find((row) => row.id === asked) ?? properties[0]
      return page(defaultRoomTypeValues(randomUUID(), property?.id ?? ''))
    }
    if (req.method !== 'POST') return text('GET or POST', { status: 405 })
    const form = await readForm(req)
    const values = roomTypeFormValues(form.id?.trim() || randomUUID(), form)
    const invalid = roomTypeInputErrors(ctx, url, req, values)
    if (invalid.length) return page(values, invalid)
    const result = (await ctx.call('hospitality_core.saveRoomType', values, url, req)) as OperationResult
    return result.ok
      ? openCreated(url, lang, PATH, values.id)
      : page(values, operationErrors(ctx, url, req, result))
  }
