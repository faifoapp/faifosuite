// `/admin/crm/imports`
import { text } from '@faifoapp/ketjs'
import type { RouteEntry } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { WIZARD_PATH, href, say } from '../../import/model.ts'
import { readScreen } from '../../import/read.ts'
import { langOf, listProps } from '../../list/read.ts'
import { batchesScreen } from './page.tsx'
import { batchList } from './read.ts'

export const batchesRoute: RouteEntry = (ctx) => async (url, req) => {
  if (req.method !== 'GET') return text('GET', { status: 405 })
  if (!(await ctx.allows(batchList.grant, url, req))) return text('Forbidden', { status: 403 })
  const lang = langOf(ctx, url, req)
  return adminClientPage(ctx, url, req, {
    title: say({ lang }, 'Nhập lead', 'Lead imports'),
    translate: false,
    words: [],
    view: batchesScreen,
    prepare: async () => {
      const vm = await readScreen(ctx, url, req)
      const createHref =
        vm.options.permissions.import && (await ctx.allows('crm.import.upload', url, req))
          ? href(vm, WIZARD_PATH)
          : null
      return {
        vm,
        list: await listProps(ctx, url, req, batchList, {
          createHref,
          create: say(vm, 'Nhập lead mới', 'New lead import'),
        }),
      }
    },
  })
}
