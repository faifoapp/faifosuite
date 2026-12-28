// The one command endpoint of the import and tag screens: what it accepts, whom it refuses, and how a
// screen's form handler answers.
import type { IncomingMessage } from 'node:http'
import { multipart, text } from '@faifoapp/ketjs'
import type { Route, Row, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import type { ValidationIssue } from '@faifoapp/ketjs-view'
import { seeOther } from '../../backend/forms.ts'
import { IMPORT_LIMITS } from '../../crm/import-contract.ts'
import { langOf } from '../list/read.ts'
import { linkFrom, records } from './model.ts'
import type { ImportIssue, Lang } from './model.ts'

type Answer = Awaited<ReturnType<Route>>
export type CommandForm = Record<string, string[]>

export const isOn = (value: unknown) => ['1', 'true', 'on'].includes(String(value))
export const fieldValue = (form: CommandForm, key: string) => form[key]?.at(-1) || ''

/** What a form handler is given: the parsed form, and its caller's scope for calls and links. */
export type Command = {
  ctx: ServeContext
  url: URL
  req: IncomingMessage
  lang: Lang
  form: CommandForm
  id: string
  version: number
  intent: string
  call: (name: string, input: Row) => Promise<Row>
  allows: (name: string) => Promise<boolean>
  /** The address of one of the module's pages in this command's scope, to render or to go to. */
  page: (path: string, params?: Record<string, unknown>) => URL
}
export type CommandHandler = {
  /** The function whose grant the command needs. */
  grant: string
  run: (command: Command) => Promise<Answer>
}

export const goTo = (page: URL) => seeOther(`${page.pathname}${page.search}`)

/** The issues of a refused call, or of a partly done one. */
export const issuesOf = (result: Row) => records(result.errors) as unknown as ImportIssue[]
export const refused = (result: Row) => result.ok === false || issuesOf(result).length > 0
/** A schema's issues in the shape the functions answer theirs. */
export const schemaIssues = (issues: readonly ValidationIssue[]): ImportIssue[] =>
  issues.map((issue) => ({ field: String(issue.field ?? ''), code: `validation.${issue.code}` }))

/** A POST another site's page sent carries the reader's session without their intent. */
export const crossSite = (req: IncomingMessage): boolean => {
  if (req.headers['sec-fetch-site'] === 'cross-site') return true
  const { origin } = req.headers
  if (!origin) return false
  try {
    return new URL(origin).host !== String(req.headers.host ?? '')
  } catch {
    return true
  }
}

const boundedBody = async (source: AsyncIterable<Uint8Array>, limit: number) => {
  const chunks: Buffer[] = []
  let bytes = 0
  for await (const chunk of source) {
    bytes += chunk.length
    if (bytes > limit) throw new Error('size')
    chunks.push(Buffer.from(chunk))
  }
  return Buffer.concat(chunks)
}

const readCommand = async (req: IncomingMessage): Promise<CommandForm> => {
  const form: CommandForm = {}
  const type = String(req.headers['content-type'] || '')
  const put = (key: string, item: string) => {
    // A checkbox group of the design system posts one field for each choice.
    if (key.startsWith('ids.') && isOn(item)) {
      form.ids = [...new Set([...(form.ids || []), key.slice(4)])]
      return
    }
    ;(form[key.replace(/\[\]$/u, '')] ??= []).push(item)
  }
  if (!type.startsWith('multipart/form-data')) {
    const raw = (await boundedBody(req, 512 * 1024)).toString('utf8')
    for (const [key, item] of new URLSearchParams(raw)) put(key, item)
    return form
  }
  let file = false
  for await (const part of multipart(req, type, {
    maxBytes: IMPORT_LIMITS.bytes + 1024 * 1024,
    maxParts: 16,
  })) {
    const bytes = await boundedBody(part.body, IMPORT_LIMITS.bytes)
    if (part.filename && bytes.length) {
      if (file || part.name !== 'file') throw new Error('format')
      file = true
      put('filename', part.filename.replace(/^.*[\\/]/u, ''))
      put('content', bytes.toString('base64'))
    } else if (!part.filename) put(part.name, bytes.toString('utf8'))
  }
  return form
}

/** Runs the handler named by the form's `operation`, for a same-origin POST from someone allowed to. */
export const commandRoute =
  (handlers: Record<string, CommandHandler>): RouteEntry =>
  (ctx) =>
  async (url, req) => {
    if (req.method !== 'POST') return text('POST', { status: 405 })
    if (crossSite(req)) return text('Forbidden', { status: 403 })
    if (!(await ctx.allows('crm.import.options', url, req))) return text('Forbidden', { status: 403 })
    let form: CommandForm
    try {
      form = await readCommand(req)
    } catch {
      return text('Invalid or oversized import request', { status: 413 })
    }
    const operation = fieldValue(form, 'operation')
    const handler = Object.hasOwn(handlers, operation) ? handlers[operation] : undefined
    if (!handler || !(await ctx.allows(handler.grant, url, req))) return text('Forbidden', { status: 403 })
    const lang = langOf(ctx, url, req)
    const from = new URL(url)
    from.searchParams.set('lang', lang)
    return handler.run({
      ctx,
      url,
      req,
      lang,
      form,
      id: fieldValue(form, 'id'),
      version: Number(fieldValue(form, 'version')),
      // The bulk bar names its buttons `action`; every other form names them `intent`.
      intent: fieldValue(form, 'intent') || fieldValue(form, 'action'),
      call: async (name, input) => (await ctx.call(name, input, url, req)) as Row,
      allows: (name) => ctx.allows(name, url, req),
      page: (path, params) => new URL(linkFrom(`${from.pathname}${from.search}`, path, params), url),
    })
  }
