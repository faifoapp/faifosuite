// `/admin/crm/imports/{id}` and what it reads beside it: the progress of a running batch and the CSV.
import { json, text, withHeaders } from '@faifoapp/ketjs'
import type { Row, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import type { Req } from '../../../backend/screen.ts'
import { readObject, records, textValue } from '../../import/model.ts'
import type { ImportIssue } from '../../import/model.ts'
import { readScreen } from '../../import/read.ts'
import { batchScreen } from './page.tsx'

const idOf = (url: URL) => decodeURIComponent(url.pathname.split('/')[4] || '')

type State = { status?: number; errors?: ImportIssue[] }

export const renderBatch = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  id: string,
  { status, errors }: State = {},
) => {
  const call = (name: string, input: Row) => ctx.call(name, input, url, req) as Promise<Row>
  const batch = readObject<Row | null>((await call('crm.import.get', { id })).batch, null)
  if (!batch) return text('Not found', { status: 404 })
  return adminClientPage(ctx, url, req, {
    title: textValue(batch.name),
    translate: false,
    words: [],
    ...(status ? { status } : {}),
    view: batchScreen,
    prepare: async () => {
      const vm = await readScreen(ctx, url, req, { errors })
      const { tab, offset, outcome, assigneeUserId, issue } = vm.query
      const [rows, performance] = await Promise.all([
        tab === 'rows'
          ? call('crm.import.rows', { id, offset: Number(offset) || 0, outcome, assigneeUserId, issue })
          : null,
        tab === 'performance' ? call('crm.import.performance', { id }) : null,
      ])
      return {
        vm,
        batch,
        clock: Date.now(),
        rows: rows && {
          rows: records(rows.rows),
          total: Number(rows.total ?? 0),
          offset: Number(rows.offset ?? 0),
        },
        performance,
      }
    },
  })
}

export const batchRoute: RouteEntry = (ctx) => async (url, req) => {
  if (req.method !== 'GET') return text('GET', { status: 405 })
  if (!(await ctx.allows('crm.import.get', url, req))) return text('Forbidden', { status: 403 })
  return renderBatch(ctx, url, req, idOf(url))
}

export const batchStatusRoute: RouteEntry = (ctx) => async (url, req) => {
  if (req.method !== 'GET') return text('GET', { status: 405 })
  if (!(await ctx.allows('crm.import.get', url, req))) return text('Forbidden', { status: 403 })
  const data = (await ctx.call('crm.import.get', { id: idOf(url) }, url, req)) as Row
  return withHeaders(json({ ...data, clock: Date.now() }, { status: data.batch ? 200 : 404 }), {
    'cache-control': 'no-store',
  })
}

export const batchExportRoute: RouteEntry = (ctx) => async (url, req) => {
  if (req.method !== 'GET') return text('GET', { status: 405 })
  if (!(await ctx.allows('crm.import.export', url, req))) return text('Forbidden', { status: 403 })
  const result = (await ctx.call(
    'crm.import.export',
    { id: idOf(url), errorsOnly: url.searchParams.get('errorsOnly') === '1' },
    url,
    req,
  )) as Row
  if (!result.ok) return text('Not found', { status: 404 })
  return withHeaders(text(String(result.content)), {
    'content-type': 'text/csv; charset=utf-8',
    'content-disposition': 'attachment; filename="crm-import-results.csv"',
    'cache-control': 'no-store',
  })
}
