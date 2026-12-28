// `/admin/crm/tags`; `tagId`, `dialog` and `targetId` open a dialog over the list.
import { text } from '@faifoapp/ketjs'
import type { Row, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import type { Req } from '../../../backend/screen.ts'
import { currentHref, readObject, say } from '../../import/model.ts'
import type { ImportIssue } from '../../import/model.ts'
import { readScreen } from '../../import/read.ts'
import { langOf, listProps } from '../../list/read.ts'
import { tagsScreen } from './page.tsx'
import type { TagDialog, TagValues } from './page.tsx'
import { tagList } from './read.ts'

type Refusal = { status?: number; errors?: ImportIssue[]; typed?: TagValues }

export const renderTags = (ctx: ServeContext, url: URL, req: Req, { status, errors, typed }: Refusal = {}) =>
  adminClientPage(ctx, url, req, {
    title: say({ lang: langOf(ctx, url, req) }, 'Nhãn hồ sơ', 'Record tags'),
    translate: false,
    words: [],
    ...(status ? { status } : {}),
    view: tagsScreen,
    prepare: async () => {
      const vm = await readScreen(ctx, url, req, { errors })
      const { tagId, dialog, targetId } = vm.query
      const { createTags, archiveTags, mergeTags } = vm.options.permissions
      const stored = tagId
        ? readObject<Row | null>(
            ((await ctx.call('crm.tag.catalogue', { id: tagId }, url, req)) as Row).selected,
            null,
          )
        : null
      const tag = stored && {
        id: String(stored.id),
        name: String(stored.name),
        color: String(stored.color ?? ''),
        active: Boolean(stored.active),
        open: Number(stored.open ?? 0),
        batches: Number(stored.batches ?? 0),
      }
      let open: TagDialog | null = null
      if (dialog === 'new' && createTags)
        open = { kind: 'new', values: typed ?? { id: vm.requestId, name: '', color: '' } }
      else if (tag && dialog === 'archive' && archiveTags && tag.active) open = { kind: 'archive', tag }
      else if (tag && dialog === 'merge' && mergeTags && tag.active) {
        const targets = vm.options.tags
          .filter((other) => other.id !== tag.id)
          .map((other) => ({ value: String(other.id), label: String(other.name) }))
        open = { kind: 'merge', tag, targets, target: targets.find((other) => other.value === targetId) }
      } else if (tag && !dialog && createTags) open = { kind: 'edit', tag, values: typed ?? tag }
      return {
        vm,
        dialog: open,
        list: await listProps(ctx, url, req, tagList, {
          covered: Boolean(open),
          createHref: createTags ? currentHref(vm, { dialog: 'new', tagId: '', targetId: '' }) : null,
          create: say(vm, 'Tạo nhãn', 'New tag'),
        }),
      }
    },
  })

export const tagsRoute: RouteEntry = (ctx) => async (url, req) => {
  if (req.method !== 'GET') return text('GET', { status: 405 })
  if (!(await ctx.allows(tagList.grant, url, req))) return text('Forbidden', { status: 403 })
  return renderTags(ctx, url, req)
}
