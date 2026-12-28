import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { collectionActions, ListPage, shell, type Frame } from '../../../../ui/page-kit.ts'
import { rowListIslands } from '../../../../ui/row-list-islands.ts'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import type { PurchaseOrderList } from '../../order-navigation.ts'
import { PurchaseListHelp } from './components/help.tsx'

export type PurchaseListPageData = {
  list: PurchaseOrderList
  rows: RowListProps
}

/** The requests or the orders: title and create action, then the islands that read the rest. */
export const purchaseListPageView = (
  _: Translator,
  frame: Frame,
  { list, rows }: PurchaseListPageData,
): TemplateResult => {
  const islands = rowListIslands(rows)
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const title = _(`purchase_backend.${list}.title`)
  return shell(
    _,
    title,
    <>
      <ListPage
        variant="operational"
        frame={frame}
        title={title}
        headerActions={islands.header}
        actions={collectionActions(_, frame)}
        controls={islands.controls}
        body={islands.body}
        footer={islands.footer}
      />
      <PurchaseListHelp list={list} lang={lang} />
    </>,
    {
      ...frame,
      chrome: null,
      topbar: false,
      ...(frame.applications
        ? { applications: { ...frame.applications, helpLabel: HELP[lang].trigger } }
        : {}),
    },
  )
}
