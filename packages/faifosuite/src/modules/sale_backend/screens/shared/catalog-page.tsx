// The page of a Sales catalog: its three islands, the main action beside the title and the guide behind Help.
import type { Translator } from '@faifoapp/ketjs'
import { html, renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { ListPage, shell } from '../../../../ui/page-kit.ts'
import type { Frame } from '../../../../ui/page-kit.ts'
import { recordModalCreateHref } from '../../../../ui/record-islands.tsx'
import { copyScope } from '../../../../ui/scope.ts'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import type { CatalogAddress } from './catalog-address.ts'
import type { catalogList } from './catalog-list.tsx'
import type { CatalogProps } from './catalog-types.ts'

const COMMON = [
  'title',
  'search',
  'searchSubmit',
  'name',
  'empty',
  'emptyHint',
  'noMatches',
  'noMatchesHint',
  'retry',
  'denied',
  'offline',
  'loadError',
]

type CatalogPage = {
  /** The catalog in the names of its islands and words: `tag` for `sale.tag-results` and `sale_backend.tag.*`. */
  name: string
  address: CatalogAddress
  list: ReturnType<typeof catalogList>
  /** The words of its own columns and facet. */
  words: readonly string[]
  help: (lang: 'vi' | 'en') => JSXChild
  /** The kind of record the main action creates; a reader who may create none gets no action. */
  create?: string | null
}

export const catalogPage = (_: Translator, frame: Frame, url: URL, page: CatalogPage) => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const word = (key: string) => _(`sale_backend.${page.name}.${key}`)
  const query = page.address.query(url)
  const source = new URL(`${page.address.path}/read`, url)
  copyScope(url, source)
  const props: CatalogProps = {
    key: `sale-${page.name}:${query.href}`,
    query,
    source: `${source.pathname}${source.search}`,
    labels: {
      ...Object.fromEntries([...COMMON, ...page.words].map((key) => [key, word(key)])),
      region: word('title'),
      empty: word('empty'),
      emptyHint: word('emptyHint'),
      loadError: word('loadError'),
      retry: word('retry'),
      selectAll: _('backend.table.selectAll'),
      selectRow: _('backend.table.selectRow'),
      sortedAscending: _('backend.table.sortAscending'),
      sortedDescending: _('backend.table.sortDescending'),
      previousPage: _('backend.chrome.previous'),
      nextPage: _('backend.chrome.next'),
      loading: _('backend.relation.loading'),
    },
  }
  const part = (name: 'controls' | 'results' | 'footer') =>
    html`${trustedMarkup(renderIsland(`sale.${page.name}-${name}`, page.list[name], props, { tag: 'div', key: ['key'] }))}`
  const framed: Frame = {
    ...frame,
    chrome: page.create
      ? { create: { label: word('create'), path: recordModalCreateHref(url, { kind: page.create }) } }
      : {},
  }
  return shell(
    _,
    word('title'),
    <>
      <ListPage
        variant="operational"
        frame={framed}
        context={null}
        title={word('title')}
        controls={part('controls')}
        body={part('results')}
        footer={part('footer')}
      />
      {page.help(lang)}
    </>,
    {
      ...framed,
      chrome: null,
      topbar: false,
      ...(framed.applications
        ? { applications: { ...framed.applications, helpLabel: HELP[lang].trigger } }
        : {}),
    },
  )
}
