import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import {
  collectionControls,
  collectionTable,
  emptyState,
  fromMarkup,
  icon,
  ListPage,
  prepareCollectionTable,
  shell,
  type Frame,
  type TableGroup,
} from '../../../../ui/page-kit.ts'
import { guidedFrame, listHelpDrawer } from '../../../user_backend/screens/list-help.tsx'
import { catalogsGuide } from '../help-content.ts'
import type { CatalogListRow } from '../types.ts'
import { catalogColumns } from './components/columns.tsx'

export type CatalogsPageData = {
  /** The rows the search bar leaves. */
  rows: CatalogListRow[]
  groups?: TableGroup<CatalogListRow>[]
  /** The search bar as markup. */
  searchBar?: string
  /** There are catalogues, and the search leaves none. */
  noMatch?: boolean
}

/** The country catalogues the deployment ships, installed or ready to install. */
export const catalogsPageView = (_: Translator, frame: Frame, data: CatalogsPageData): TemplateResult => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const title = _('address_backend.title')
  const { frame: listed, table } = prepareCollectionTable(
    _,
    { ...frame, chrome: { ...frame.chrome, search: null, searchContent: fromMarkup(data.searchBar) } },
    {
      rows: data.rows,
      id: (row) => `${row.countryCode}:${row.version}`,
      rowHref: (row) => row.href,
      columns: catalogColumns(_),
      ...(data.groups ? { groups: data.groups } : {}),
    },
    { paginate: !data.groups },
  )
  return shell(
    _,
    title,
    <>
      <ListPage
        variant="operational"
        frame={listed}
        title={title}
        controls={collectionControls(_, title, listed)}
        status={`${title}: ${String(data.rows.length)}`}
        body={
          data.rows.length || data.groups?.length
            ? collectionTable(_, table)
            : data.noMatch
              ? emptyState(_('backend.collection.noMatch'), _('backend.collection.noMatchHint'), {
                  icon: icon('search'),
                })
              : emptyState(_('address_backend.empty'), _('address_backend.emptyHint'))
        }
      />
      {listHelpDrawer('address-catalogs-help', catalogsGuide[lang], lang)}
    </>,
    guidedFrame(listed, lang),
  )
}
