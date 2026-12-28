// Server half of the configuration modals (accounts, journals, taxes, payment terms): the context
// one record opens with, and the way an old address of its form reaches it.
import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { recordModalCreateHref, recordModalHref } from '../../ui/record-islands.tsx'
import type { AnyRow } from '../backend/row-list.ts'
import { seeOther } from '../backend/forms.ts'
import type { ConfigurationData } from './components/configuration-modal.tsx'
import { forbidden, recordContextAnswer, type Req } from './page.ts'

type Read = { ctx: ServeContext; url: URL; req: Req }

export const configurationContext =
  (options: {
    needs: string
    save: string
    /** Message prefixes the modal reads. */
    words: readonly string[]
    find: (read: Read, id: string) => Promise<AnyRow | undefined>
    /** The form's values for a record, or for a new one when `row` is absent. */
    values: (row: AnyRow | undefined, url: URL) => ConfigurationData['record']
    choices?: (read: Read, row: AnyRow | undefined) => Promise<ConfigurationData['choices']>
    details?: (read: Read, row: AnyRow) => ConfigurationData['details']
    lines?: (read: Read, row: AnyRow) => ConfigurationData['lines']
    relations?: (read: Read) => Promise<ConfigurationData['relations']>
  }) =>
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const creating = params.id === 'new'
    const edit = await ctx.allows(options.save, url, req)
    if (!(await ctx.allows(options.needs, url, req)) || (creating && !edit)) return forbidden()
    const read = { ctx, url, req }
    const row = creating ? undefined : await options.find(read, params.id!)
    if (!creating && !row) return text('Not found', { status: 404 })
    const data: ConfigurationData = {
      id: row ? String(row.id) : randomUUID(),
      lang: ctx.localeOf(url, req) === 'en' ? 'en' : 'vi',
      record: options.values(row, url),
      edit,
      choices: (await options.choices?.(read, row)) ?? {},
      relations: await options.relations?.(read),
      details: row ? options.details?.(read, row) : undefined,
      lines: row ? options.lines?.(read, row) : undefined,
    }
    return recordContextAnswer(ctx, url, req, data, options.words)
  }

const FORM_PARAMS = ['create', 'edit', 'line', 'editLine', 'invalid', 'returnTo']

/** `?create=1` and `?edit={id}` opened the form before it was a record modal; null for any other address. */
export const movedForm = (
  url: URL,
  options: { path: string; kind: string; create?: string; edit?: string; always?: boolean },
): string | null => {
  const target = new URL(url)
  target.pathname = options.path
  if (options.edit) target.searchParams.delete(options.edit)
  for (const key of FORM_PARAMS) target.searchParams.delete(key)
  const id = url.searchParams.get(options.edit ?? 'edit')
  if (id) return recordModalHref(target, { kind: options.kind, id })
  return options.always || url.searchParams.get(options.create ?? 'create') === '1'
    ? recordModalCreateHref(target, { kind: options.kind })
    : null
}

/** The page a form used to have: it opens the list with the form over it. */
export const movedFormPage =
  (options: { path: string; kind: string }) =>
  (_ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    return seeOther(movedForm(url, { ...options, always: true })!)
  }

/** The version a record's form is filled from, which its save sends back. */
export const versionValue = (row: AnyRow | undefined) => ({ revision: String(row?.revision ?? 0) })
