import { rowListIslands } from '../../../../ui/row-list-islands.ts'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import type { Translator } from '@faifoapp/ketjs'
import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import {
  collectionActions,
  collectionSelection,
  LinkButton,
  ListPage,
  shell,
  type Frame,
} from '../../../../ui/page-kit.ts'
import type { TableSelection } from '../../../../ui/index.ts'
import { SaleOrderHelp } from '../order/help.tsx'

export type QuotationsScreenOptions = {
  /** The list's three islands (`rowListIslands(quotationListProps(...))`). */
  islands: { controls: JSXChild; body: JSXChild; footer: JSXChild }
  /** Localized `/admin/sales/quotations/new` URL with the list as its way back; null without permission. */
  createHref: string | null
  selection?: TableSelection | null
  lang: 'vi' | 'en'
}

/** The quotations document: the title and its create action, then the islands that read the rest. */
export const quotationsScreen = (
  _: Translator,
  frame: Frame,
  options: QuotationsScreenOptions,
): TemplateResult =>
  shell(
    _,
    _('sale_backend.quotations.title'),
    <>
      <ListPage
        variant="operational"
        frame={frame}
        title={_('sale_backend.quotation.title')}
        headerActions={
          options.createHref ? (
            <LinkButton label={_('sale_backend.action.create')} href={options.createHref} variant="primary" />
          ) : null
        }
        actions={collectionActions(_, frame)}
        controls={options.islands.controls}
        selection={collectionSelection(_, frame, options.selection)}
        body={options.islands.body}
        footer={options.islands.footer}
      />
      <SaleOrderHelp lang={options.lang} />
    </>,
    { ...frame, chrome: null, topbar: false },
  )

export type QuotationsPageData = Omit<QuotationsScreenOptions, 'islands'> & { list: RowListProps }

export const quotationsPageView = (_: Translator, frame: Frame, { list, ...options }: QuotationsPageData) =>
  quotationsScreen(_, frame, { ...options, islands: rowListIslands(list) })
