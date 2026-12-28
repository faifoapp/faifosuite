import { text, type ServeContext, type Translator } from '@faifoapp/ketjs'
import type { Route } from '@faifoapp/ketjs'
import type { FaifoTableRow } from 'faifo-design'
import { adminClientPage } from '../../backend/client-page.ts'
import { rowListReadRoute } from '../../backend/row-list-islands.ts'
import { rowListAnswer, rowListBar, rowListTarget } from '../../backend/row-list-read.ts'
import type { RowListSpec } from '../../backend/row-list.ts'
import type { AnyRow, Req } from '../../backend/screen.ts'
import { posScopedHref, posScopeQuery } from '../navigation.ts'
import { posListPageView, type PosListPageData } from './list-screen.tsx'
import { posListName, posListProps, type PosListView } from './list-view.ts'
import { labelOf, posLang } from './read.ts'

/** One list of the module, on the suite's shared collection islands. */
export type PosList = PosListView & {
  spec: RowListSpec
  permission: string
  rows: (ctx: ServeContext, url: URL, req: Req, _: Translator) => Promise<AnyRow[]>
  view: (_: Translator, row: AnyRow) => FaifoTableRow
  /** The pages that create something for this list, the main one last. */
  creates?: ReadonlyArray<{ step: 'new' | 'link'; permission: string; label: string }>
  /** What a native POST to the list's address does: the form its create page also has. */
  post?: (ctx: ServeContext) => Route
}

const searchOptions = (_: Translator, list: PosList) => ({
  name: posListName(list),
  bodyId: `pos-${list.words}-list`,
  functions: {
    apply: 'pos_backend.applySearchFilter',
    saveFavorite: 'pos_backend.saveSearchFavorite',
    deleteFavorite: 'pos_backend.deleteSearchFavorite',
    setDefaultFavorite: 'pos_backend.setDefaultSearchFavorite',
  },
  labels: { searchPlaceholder: _(`pos_backend.${list.words}.title`) },
})

const readList = async (list: PosList, ctx: ServeContext, url: URL, req: Req, target: URL) => {
  const _ = ctx.translate(ctx.localeOf(url, req))
  return rowListAnswer<AnyRow>(ctx, url, req, {
    spec: list.spec,
    rows: await list.rows(ctx, url, req, _),
    target,
    search: searchOptions(_, list),
    groupLabel: (key, value) => {
      const raw = value == null ? '' : String(value)
      if (!raw) return _('backend.chrome.groupEmpty')
      return key === 'state' ? labelOf(_, list.words === 'orders' ? 'orderState' : 'sessionState', raw) : raw
    },
    view: (row) => list.view(_, row),
  })
}

export const listReadRoute = (list: PosList) =>
  rowListReadRoute(async (ctx, url, req, href) => {
    if (!(await ctx.allows(list.permission, url, req))) return null
    const target = rowListTarget(url, href, list.path)
    if (target) return readList(list, ctx, url, req, target)
  })

export const listRoute =
  (list: PosList) =>
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method === 'POST' && list.post) return list.post(ctx)(url, req, params)
    if (req.method !== 'GET') return text(list.post ? 'GET or POST' : 'GET', { status: 405 })
    if (!(await ctx.allows(list.permission, url, req))) return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: `pos_backend.${list.words}.title`,
      words: ['pos_backend.'],
      view: posListPageView,
      prepare: async (_): Promise<PosListPageData> => {
        const target = rowListTarget(url, url.pathname + url.search, list.path)!
        const [initial, bar, allowed] = await Promise.all([
          readList(list, ctx, url, req, target),
          rowListBar(ctx, url, req, list.spec, target, searchOptions(_, list)),
          Promise.all((list.creates ?? []).map(({ permission }) => ctx.allows(permission, url, req))),
        ])
        const creates = (list.creates ?? [])
          .filter((_create, index) => allowed[index])
          .map(({ step, label }) => ({
            label: _(label),
            page: posScopedHref(`${list.path}/${step}`, url),
          }))
        const props = posListProps(_, list, {
          href: target.pathname + target.search,
          initial,
          scope: posScopeQuery(url),
          controls: { kind: 'bar', config: initial.search ?? bar },
          creates,
        })
        return {
          title: _(`pos_backend.${list.words}.title`),
          guide: list.guide,
          lang: posLang(_),
          list: props,
        }
      },
    })
  }
