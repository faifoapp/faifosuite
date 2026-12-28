// What every import and tag screen reads before it draws.
import { randomUUID } from 'node:crypto'
import type { ServeContext } from '@faifoapp/ketjs'
import type { Req } from '../../backend/screen.ts'
import { langOf } from '../list/read.ts'
import { COMMAND_PATH, linkFrom, say } from './model.ts'
import type { ImportIssue, ImportOptions, ScreenModel } from './model.ts'

/** Commands a screen offers beyond those `crm.import.options` already answers for. */
const GRANTS = {
  tagRecords: 'crm.case.tags',
  archiveTags: 'crm.tag.archive',
  mergeTags: 'crm.tag.merge',
  export: 'crm.import.export',
  tagBatch: 'crm.import.tag',
  stop: 'crm.import.stop',
  resume: 'crm.import.resume',
  seeTags: 'crm.tag.catalogue',
  seeRecords: 'crm.case.tagged',
  seeImports: 'crm.import.list',
  seeCases: 'crm.case.list',
}

export const readScreen = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  refused: { errors?: ImportIssue[]; notice?: string } = {},
): Promise<ScreenModel> => {
  const lang = langOf(ctx, url, req)
  const names = Object.keys(GRANTS) as Array<keyof typeof GRANTS>
  const [options, allowed] = await Promise.all([
    ctx.call('crm.import.options', {}, url, req) as Promise<ImportOptions>,
    Promise.all(names.map((name) => ctx.allows(GRANTS[name], url, req))),
  ])
  const query = Object.fromEntries(url.searchParams)
  const saved =
    query.notice === 'saved' ? say({ lang }, 'Thao tác đã được lưu.', 'The change was saved.') : ''
  const href = `${url.pathname}${url.search}`
  return {
    lang,
    href,
    query,
    action: linkFrom(href, COMMAND_PATH),
    requestId: randomUUID(),
    options: {
      ...options,
      permissions: {
        ...options.permissions,
        ...Object.fromEntries(names.map((name, index) => [name, allowed[index]!])),
      },
    },
    errors: refused.errors ?? [],
    notice: refused.notice ?? saved,
  }
}
