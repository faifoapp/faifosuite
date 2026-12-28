import type { MenuNode, ServeContext } from '@faifoapp/ketjs'
import type { Req } from '../../screen.ts'
import { viewerMenu } from '../../viewer-menu.ts'
import { inScope } from '../../../../ui/scope.ts'

type Result = { label: string; href: string }
export type SearchSection = {
  id: 'menus' | 'products' | 'partners'
  items: Result[]
  /** Its records could not be read; the other sections still answer. */
  failed?: boolean
}
export type SearchPageData = { query: string; sections: SearchSection[] }

const normalized = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLocaleLowerCase()

const menuResults = (nodes: MenuNode[], query: string, ancestors: string[] = []): Result[] =>
  nodes.flatMap((node) => {
    const labels = [...ancestors, node.label]
    return [
      ...(node.path && normalized(labels.join(' ')).includes(query)
        ? [{ label: labels.join(' / '), href: node.path }]
        : []),
      ...menuResults(node.children, query, labels),
    ]
  })

// Providers use the same checked, company-scoped functions as their collection.
// Missing modules and disallowed screens never run a record query.
const providers = [
  { id: 'products', fn: 'product.listTemplates', path: '/admin/product/templates' },
  { id: 'partners', fn: 'partner.listPartners', path: '/admin/partner/partners' },
] as const

export const readSearch = async (ctx: ServeContext, url: URL, req: Req): Promise<SearchPageData> => {
  const query = (url.searchParams.get('q') ?? '').trim().slice(0, 200)
  if (!query) return { query, sections: [] }
  const menuUrl = new URL(url)
  menuUrl.searchParams.delete('menu')
  const menu = await viewerMenu(ctx, menuUrl, req)
  const available = menuResults(menu, '')
  const live = await ctx.live(req)
  const records = await Promise.all(
    providers.map(async ({ id, fn, path }): Promise<SearchSection[]> => {
      if (
        !live.functions[fn] ||
        !available.some((item) => item.href.split('?')[0] === path) ||
        !(await ctx.allows(fn, url, req))
      )
        return []
      try {
        const rows = (await ctx.call(fn, { search: query, limit: 8 }, url, req)) as {
          id: string
          name: string
        }[]
        const href = (record: string) => inScope(url, `${path}/${encodeURIComponent(record)}`)
        return [{ id, items: rows.map((row) => ({ label: row.name, href: href(row.id) })) }]
      } catch {
        return [{ id, items: [], failed: true }]
      }
    }),
  )
  const menus = menuResults(menu, normalized(query))
    .slice(0, 20)
    .map((item) => ({ ...item, href: inScope(url, item.href) }))
  return { query, sections: [{ id: 'menus', items: menus }, ...records.flat()] }
}
