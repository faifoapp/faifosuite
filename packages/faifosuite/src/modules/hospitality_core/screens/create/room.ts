import { randomUUID } from 'node:crypto'
import { text, type Route, type RouteEntry, type ServeContext, type Translator } from '@faifoapp/ketjs'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { defaultRoomValues, roomFormValues, roomOptions } from '../request/room.tsx'
import { operationErrors } from '../request/common.tsx'
import type { OperationResult } from '../request/common.tsx'
import { roomFormData } from '../shared/room.tsx'
import type { RoomFormValues } from '../shared/room.tsx'
import { hospitalityScopedHref } from '../scoped-href.ts'
import { answerCreatePage, createLinks, createRefusal, openCreated } from './answer.ts'
import type { CreatePage } from './page.tsx'

const PATH = '/admin/hospitality/rooms'

export const newRoomPage = (
  _: Translator,
  values: RoomFormValues,
  options: Pick<Awaited<ReturnType<typeof roomOptions>>, 'properties' | 'roomTypes' | 'buildings' | 'floors'>,
  locale: string,
  url: URL,
  errors: readonly string[] = [],
): CreatePage => {
  const { action, back } = createLinks(url, locale, PATH, values.propertyId)
  const title = _('hospitality_core.room.create.title')
  return {
    title,
    section: { title, hint: _('hospitality_core.room.create.hint') },
    refused: createRefusal(_, errors),
    form: roomFormData(
      _,
      values,
      options.properties,
      options.roomTypes,
      options.buildings,
      options.floors,
      locale,
      action,
      _('hospitality_core.room.action.create'),
      back,
      true,
      url.href,
    ),
  }
}

/**
 * Create a room. A property without room types has nothing to put it in, so a visit opens the list instead.
 * A submit is about the property in its form, and keeps what was typed when it is refused.
 */
export const hospitalityRequestRoomsNew: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (!(await ctx.allows('hospitality_core.saveRoom', url, req))) return text('Forbidden', { status: 403 })
    const lang = ctx.localeOf(url, req)
    type Options = Awaited<ReturnType<typeof roomOptions>>
    const page = (values: RoomFormValues, options: Options, errors?: readonly string[]) =>
      answerCreatePage(ctx, url, req, 'hospitality_core.room.create.title', (_) =>
        newRoomPage(_, values, options, lang, url, errors),
      )
    if (req.method === 'GET') {
      const asked = url.searchParams.get('property')?.trim() || undefined
      const options = await roomOptions(ctx, url, req, asked)
      if (!options.propertyId || !options.roomTypes.length)
        return seeOther(hospitalityScopedHref(url, `${PATH}?lang=${encodeURIComponent(lang)}`))
      return page(defaultRoomValues(randomUUID(), options.propertyId, options.roomTypes[0]!.id), options)
    }
    if (req.method !== 'POST') return text('GET or POST', { status: 405 })
    const form = await readForm(req)
    const values = roomFormValues(form.id?.trim() || randomUUID(), form)
    const result = (await ctx.call('hospitality_core.saveRoom', values, url, req)) as OperationResult
    if (result.ok) return openCreated(url, lang, PATH, values.id)
    return page(
      values,
      await roomOptions(ctx, url, req, values.propertyId),
      operationErrors(ctx, url, req, result),
    )
  }
