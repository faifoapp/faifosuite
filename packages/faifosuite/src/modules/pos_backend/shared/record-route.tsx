import { json, text, withHeaders, type ServeContext, type Translator } from '@faifoapp/ketjs'
import type { Route } from '@faifoapp/ketjs'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { RecordDefinition } from '../../../ui/client/record-runtime.tsx'
import type { RecordPageIslandProps } from '../../../ui/record-islands.tsx'
import { adminClientPage } from '../../backend/client-page.ts'
import type { Req } from '../../backend/screen.ts'
import { nativeSubmit } from '../commands.ts'
import { posRecordPages } from '../record-pages.ts'
import type { PosGuide } from './help.tsx'
import type { PosRecordIsland } from './islands.ts'
import { pageUrlOf, posEnvelope, posLang } from './read.ts'
import type { PosRecordData } from './record-actions.tsx'
import {
  posIslandHost,
  type posRecordPageView,
  posRecordShell,
  type PosRecordPageData,
} from './record-screen.tsx'
import { staticRecord, type PosRefused } from './static-record.tsx'

type PageRecord<Data> = { data: Data }

/** One record page of the module: who may open it, what it reads and which commands its forms name. */
export type PosRecordRoute<Data extends PosRecordData & { title: string }> = {
  definition: RecordDefinition<Data>
  island: PosRecordIsland
  guide: PosGuide
  /** The menu entry the page belongs to. */
  active: string
  permission: string
  /** Null when there is no such record in this scope. `page` is the page's own URL. */
  read: (
    ctx: ServeContext,
    page: URL,
    req: Req,
    id: string,
    _: Translator,
  ) => Promise<PageRecord<Data> | null>
  /** The command a native form names on this page, or null. */
  command: (action: string) => string | null
  /** Where a native submit goes once stored. */
  done: (page: URL, data: { command: string; id: string }) => string
  /** The id of a page that creates a record, which has no `{id}` in its path. */
  id?: string
  /** Draws the page around the record, for a page that is not itself a record page. */
  render?: (
    _: Translator,
    frame: Parameters<typeof posRecordPageView>[1],
    data: PosRecordPageData,
    body?: JSXChild,
  ) => ReturnType<typeof posRecordPageView>
}

/** The page: a document with the whole record in it, or the same data for the client's own view. */
export const recordPageRoute =
  <Data extends PosRecordData & { title: string }>(
    options: PosRecordRoute<Data>,
    submitted?: Record<string, string>,
  ) =>
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    const id = options.id ?? params.id!
    let refused: PosRefused | undefined
    if (req.method === 'POST') {
      let command = ''
      const outcome = await nativeSubmit(
        ctx,
        url,
        req,
        (action) => {
          command = action
          return options.command(action)
        },
        id,
        (made) => options.done(url, { command, id: made }),
        submitted,
      )
      if (outcome.answer) return outcome.answer
      refused = outcome.refused
    }
    if (!(await ctx.allows(options.permission, url, req))) return text('Forbidden', { status: 403 })
    const _ = ctx.translate(ctx.localeOf(url, req))
    const record = await options.read(ctx, url, req, id, _)
    if (!record) return text('not found', { status: 404 })
    const envelope = await posEnvelope(ctx, url, req, record.data)
    const props: RecordPageIslandProps = {
      id,
      title: record.data.title,
      loading: _('backend.relation.loading'),
      back: record.data.back,
      ...(options.definition.size === 'large' ? { width: 'wide' } : {}),
      envelope,
    }
    return adminClientPage(ctx, url, req, {
      title: record.data.title,
      translate: false,
      active: options.active,
      status: refused ? 422 : undefined,
      words: ['pos_backend.'],
      prepare: (): PosRecordPageData => ({
        island: options.island,
        guide: options.guide,
        lang: posLang(_),
        props,
      }),
      view: (translate, frame, data) => {
        // A refused native form keeps what was typed; the runtime would start over from the record.
        const body = refused
          ? staticRecord(options.definition, props, envelope, refused, options.render !== undefined)
          : posIslandHost(data.island, data.props, posRecordPages[data.island])
        return options.render
          ? options.render(translate, frame, data, body)
          : posRecordShell(translate, frame, {
              title: data.props.title,
              guide: data.guide,
              lang: data.lang,
              body,
            })
      },
    })
  }

/** What the open page reads again after a command, or when its first answer went stale. */
export const recordContextRoute =
  <Data extends PosRecordData & { title: string }>(options: PosRecordRoute<Data>) =>
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows(options.permission, url, req))) return text('Forbidden', { status: 403 })
    const _ = ctx.translate(ctx.localeOf(url, req))
    const page = pageUrlOf(url)
    const record = await options.read(ctx, page, req, options.id ?? params.id!, _)
    if (!record) return text('not found', { status: 404 })
    return withHeaders(json(await posEnvelope(ctx, page, req, record.data)), {
      'cache-control': 'private, no-store',
    })
  }
