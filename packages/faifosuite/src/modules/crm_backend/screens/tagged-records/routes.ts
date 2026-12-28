// `/admin/crm/tagged-records`, by tag (`tagId`, `untagged`) or by import batch (`batchId`).
import { text } from '@faifoapp/ketjs'
import type { Row, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import type { Req } from '../../../backend/screen.ts'
import { readObject, say } from '../../import/model.ts'
import type { ImportIssue } from '../../import/model.ts'
import { readScreen } from '../../import/read.ts'
import { langOf, listProps } from '../../list/read.ts'
import { BULK_FORM, taggedScreen } from './page.tsx'
import type { TagRequest } from './page.tsx'
import { tagChoices, taggedList } from './read.ts'

type State = {
  status?: number
  errors?: ImportIssue[]
  notice?: string
  /** The tag dialog over the checked records. */
  ask?: TagRequest
  /** Records to leave checked. */
  checked?: string[]
}

export const renderTagged = (ctx: ServeContext, url: URL, req: Req, state: State = {}) =>
  adminClientPage(ctx, url, req, {
    title: say(
      { lang: langOf(ctx, url, req) },
      'Hồ sơ theo nhãn và lô nhập',
      'Records by tag and import batch',
    ),
    translate: false,
    words: ['backend.'],
    ...(state.status ? { status: state.status } : {}),
    view: taggedScreen,
    prepare: async () => {
      const vm = await readScreen(ctx, url, req, state)
      const { batchId } = vm.query
      const batch =
        batchId && (await ctx.allows('crm.import.get', url, req))
          ? readObject<Row | null>(
              ((await ctx.call('crm.import.get', { id: batchId }, url, req)) as Row).batch,
              null,
            )
          : null
      return {
        vm,
        batch: batchId ? { id: batchId, name: String(batch?.name ?? '') } : null,
        ask: state.ask ? { ...state.ask, tags: await tagChoices({ ctx, url, req }) } : null,
        list: await listProps(ctx, url, req, taggedList, {
          covered: Boolean(state.ask),
          selection: vm.options.permissions.tagRecords ? { formId: BULK_FORM, fieldName: 'ids' } : null,
          checked: state.ask?.ids ?? state.checked ?? [],
        }),
      }
    },
  })

export const taggedRoute: RouteEntry = (ctx) => async (url, req) => {
  if (req.method !== 'GET') return text('GET', { status: 405 })
  if (!(await ctx.allows(taggedList.grant, url, req))) return text('Forbidden', { status: 403 })
  return renderTagged(ctx, url, req)
}
