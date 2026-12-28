import { renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import type { Translator } from '@faifoapp/ketjs'
import { ListPage, shell } from '../../../../ui/page-kit.ts'
import type { Frame } from '../../../../ui/page-kit.ts'
import { pricelistHelpDrawer } from '../pricelist/shell.tsx'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import { pricelistIslands } from './islands.ts'
import type { Props } from './query.ts'
import { modalWorkspace } from '../../../../ui/modal.tsx'
import { pricelistCreateModal, type PricelistCreateOptions } from './components/create.tsx'

export function pricelistsScreen(_: Translator, frame: Frame, options: { props: Props; canCreate: boolean }) {
  const island = (name: keyof typeof pricelistIslands) =>
    trustedMarkup(renderIsland(name, (props) => pricelistIslands[name].view!(props as Props), options.props))
  return shell(
    _,
    _('pricing_backend.title'),
    <>
      <ListPage
        variant="operational"
        frame={frame}
        title={_('pricing_backend.title')}
        headerActions={options.canCreate ? island('pricing.list-create') : null}
        controls={island('pricing.list-controls')}
        body={island('pricing.list-results')}
        footer={island('pricing.list-footer')}
      />
      {pricelistHelpDrawer(_.locale === 'en' ? 'en' : 'vi')}
    </>,
    {
      ...frame,
      chrome: null,
      topbar: false,
      ...(frame.applications
        ? {
            applications: { ...frame.applications, helpLabel: HELP[_.locale === 'en' ? 'en' : 'vi'].trigger },
          }
        : {}),
    },
  )
}

export type PricelistsPageData = {
  list: Props
  canCreate: boolean
  /** The create form over the list, or null while it is closed. */
  create: PricelistCreateOptions | null
}

export const pricelistsPageView = (_: Translator, frame: Frame, data: PricelistsPageData) => {
  const workspace = pricelistsScreen(_, frame, { props: data.list, canCreate: data.canCreate })
  return data.create ? modalWorkspace(workspace, pricelistCreateModal(_, data.create)) : workspace
}
