import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { markupOf } from '../../ui/markup-data.ts'
import { inScope, sameScope, SCOPE_KEYS } from '../../ui/scope.ts'
import { adminClientPage } from '../backend/client-page.ts'
import { readForm, seeOther } from '../backend/forms.ts'
import { rowListTarget } from '../backend/row-list-read.ts'
import { rowListSearch } from '../backend/row-list.ts'
import type { AnyRow, Req } from '../backend/screen.ts'
import { crossSite } from '../user_backend/request.ts'
import { countryName, countryTitle } from './page-titles.ts'
import { ADDRESSES_PATH, countryPath } from './paths.ts'
import { catalogListSearch } from './search.ts'
import { catalogsPageView, countryPageView } from './screens/index.ts'
import type { CatalogRow } from './screens/index.ts'

const WORDS = ['address_backend.', 'address.']

/** The menu's own permission. Installing is an internal function, so its route asks for it too. */
const mayManage = (ctx: ServeContext, url: URL, req: Req) => ctx.allows('address.catalogStatus', url, req)

const catalogRows = async (ctx: ServeContext, url: URL, req: Req): Promise<CatalogRow[]> => {
  const [available, statuses] = await Promise.all([
    ctx.call('address.availableCatalogs', {}, url, req) as Promise<AnyRow[]>,
    ctx.call('address.catalogStatus', {}, url, req) as Promise<AnyRow[]>,
  ])
  const status = new Map(statuses.map((row) => [String(row.countryId), row]))
  return available.map((row) => {
    const installed = status.get(String(row.countryCode))
    return {
      countryCode: String(row.countryCode),
      version: String(row.version),
      recommended: Boolean(row.recommended),
      installed: installed?.status === 'active',
      status: installed?.status ? String(installed.status) : null,
      recordCount: installed?.recordCount == null ? null : Number(installed.recordCount),
      codeSystem: installed?.codeSystem ? String(installed.codeSystem) : null,
    }
  })
}

/** Whether a list address says more than whose data it shows. */
const searched = (list: URL) => [...list.searchParams.keys()].some((key) => !SCOPE_KEYS.includes(key))

/**
 * The list a country was opened from, as it was searched, and the country's own addresses that keep it.
 * An address that names no list of catalogues returns to the plain one.
 */
const listReturn = (url: URL) => {
  const asked = rowListTarget(url, url.searchParams.get('returnTo'), ADDRESSES_PATH)
  const list = asked && sameScope(asked, url) && searched(asked) ? `${asked.pathname}${asked.search}` : null
  return {
    href: list ?? inScope(url, ADDRESSES_PATH),
    keep: (path: string) => withReturn(inScope(url, path), list),
  }
}

const withReturn = (path: string, list: string | null): string => {
  if (!list) return path
  const target = new URL(path, 'http://ket.local')
  target.searchParams.set('returnTo', list)
  return `${target.pathname}${target.search}`
}

const catalogs =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await mayManage(ctx, url, req))) return text('Forbidden', { status: 403 })
    const all = await catalogRows(ctx, url, req)
    return adminClientPage(ctx, url, req, {
      title: 'address_backend.title',
      active: ADDRESSES_PATH,
      words: WORDS,
      view: catalogsPageView,
      prepare: async (_) => {
        const shown = rowListTarget(url, `${url.pathname}${url.search}`, ADDRESSES_PATH)
        const list = shown && searched(shown) ? `${shown.pathname}${shown.search}` : null
        const { frame, rows, groups } = await rowListSearch(ctx, url, req, {
          spec: catalogListSearch,
          rows: all.map((row) => ({
            ...row,
            title: countryName(_, row.countryCode),
            href: withReturn(inScope(url, countryPath(row.countryCode)), list),
            installAction: withReturn(inScope(url, `${countryPath(row.countryCode)}/install`), list),
          })),
          frame: {},
          name: 'address-catalog-filter',
          bodyId: 'address-catalog-list',
          functions: {
            apply: 'address_backend.applySearchFilter',
            saveFavorite: 'address_backend.saveSearchFavorite',
            deleteFavorite: 'address_backend.deleteSearchFavorite',
            setDefaultFavorite: 'address_backend.setDefaultSearchFavorite',
          },
          labels: { searchPlaceholder: _('address_backend.title') },
          groupLabel: (key, value) => {
            const raw = value == null ? '' : String(value)
            if (key === 'installed')
              return _(`address_backend.state.${raw === 'false' ? 'available' : 'installed'}`)
            return raw || _('backend.chrome.groupEmpty')
          },
        })
        return {
          rows,
          ...(groups ? { groups } : {}),
          ...(all.length && !rows.length ? { noMatch: true } : {}),
          searchBar: markupOf(frame.chrome?.searchContent),
        }
      },
    })
  }

const country =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await mayManage(ctx, url, req))) return text('Forbidden', { status: 403 })
    const countryCode = params.countryCode.toUpperCase()
    const catalog = (await catalogRows(ctx, url, req)).find((row) => row.countryCode === countryCode)
    if (!catalog) return text('Not found', { status: 404 })
    const path = countryPath(countryCode)
    const parentId = catalog.installed ? url.searchParams.get('parentId') : null
    const refused = url.searchParams.get('error')
    const named = countryTitle(countryCode)
    const back = listReturn(url)
    return adminClientPage(ctx, url, req, {
      title: named ?? countryCode,
      translate: named !== null,
      active: ADDRESSES_PATH,
      words: WORDS,
      view: countryPageView,
      prepare: async (_) => {
        const [divisions, parents] = await Promise.all([
          catalog.installed
            ? (ctx.call(
                'address.listDivisionChildren',
                { countryCode, parentId, limit: 1000 },
                url,
                req,
              ) as Promise<AnyRow[]>)
            : [],
          parentId
            ? (ctx.call('address.resolveDivisionPath', { id: parentId }, url, req) as Promise<AnyRow[]>)
            : [],
        ])
        const parent = parents.at(-1)
        const above = parents.at(-2)
        return {
          catalog,
          divisions: divisions.map((row) => ({
            id: String(row.id),
            code: String(row.code),
            officialName: String(row.officialName),
            kind: String(row.kind),
            href: back.keep(`${path}?parentId=${encodeURIComponent(String(row.id))}`),
          })),
          parentName: parent ? String(parent.officialName) : null,
          backHref: above
            ? back.keep(`${path}?parentId=${encodeURIComponent(String(above.id))}`)
            : parent
              ? back.keep(path)
              : back.href,
          installAction: back.keep(`${path}/install`),
          ...(refused && _.resolves(`address.error.${refused}`) ? { error: `address.error.${refused}` } : {}),
        }
      },
    })
  }

const install =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'POST') return text('POST', { status: 405 })
    if (crossSite(req) || !(await mayManage(ctx, url, req))) return text('Forbidden', { status: 403 })
    const { action } = await readForm(req)
    const result = (await ctx.call(
      'address.installCatalog',
      { countryCode: params.countryCode, version: action || undefined },
      url,
      req,
    )) as { ok?: boolean; errors?: Array<{ code?: string }> }
    const page = countryPath(params.countryCode.toUpperCase())
    const back = listReturn(url)
    if (result.ok) return seeOther(back.keep(page))
    const code = result.errors?.[0]?.code?.replace('address.error.', '') ?? 'bundleInvalid'
    return seeOther(back.keep(`${page}?error=${encodeURIComponent(code)}`))
  }

export const routes: Record<string, RouteEntry> = {
  [ADDRESSES_PATH]: catalogs,
  [`${ADDRESSES_PATH}/{countryCode}`]: country,
  [`${ADDRESSES_PATH}/{countryCode}/install`]: install,
}
