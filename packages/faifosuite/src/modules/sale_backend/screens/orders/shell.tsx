import { rowListIslands } from '../../../../ui/row-list-islands.ts'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import type { Translator } from '@faifoapp/ketjs'
import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import {
  collectionActions,
  collectionSelection,
  ListPage,
  shell,
  type Frame,
} from '../../../../ui/page-kit.ts'
import * as designSystem from 'faifo-design'
import type { TableSelection } from '../../../../ui/index.ts'
import { SalesOrdersHelp } from './components/help.tsx'

export type OrdersScreenOptions = {
  /** The list's three islands (`rowListIslands(orderListProps(...))`). */
  islands: { controls: JSXChild; body: JSXChild; footer: JSXChild }
  /** The variant the list is narrowed to (P32), and the way back to every order. */
  narrowedTo?: { label: string; clearHref: string }
  selection?: TableSelection | null
  lang: 'vi' | 'en'
}

/** The sales orders document: the title, the variant notice if any, then the islands that read the rest. */
export const ordersScreen = (_: Translator, frame: Frame, options: OrdersScreenOptions): TemplateResult =>
  shell(
    _,
    _('sale_backend.orders.title'),
    <>
      <ListPage
        variant="operational"
        frame={frame}
        title={_('sale_backend.orderList.title')}
        actions={collectionActions(_, frame)}
        controls={options.islands.controls}
        selection={collectionSelection(_, frame, options.selection)}
        footer={options.islands.footer}
        body={
          options.narrowedTo ? (
            <designSystem.Stack
              items={[
                <designSystem.Notice
                  tone="info"
                  title={_('sale_backend.orderList.byVariant.title', { variant: options.narrowedTo.label })}
                  message={_('sale_backend.orderList.byVariant.message')}
                  actions={
                    <designSystem.LinkButton
                      href={options.narrowedTo.clearHref}
                      label={_('sale_backend.orderList.byVariant.clear')}
                      variant="secondary"
                    />
                  }
                />,
                options.islands.body,
              ]}
            />
          ) : (
            options.islands.body
          )
        }
      />
      <SalesOrdersHelp lang={options.lang} />
    </>,
    { ...frame, chrome: null, topbar: false },
  )

export type OrdersPageData = Omit<OrdersScreenOptions, 'islands'> & { list: RowListProps }

export const ordersPageView = (_: Translator, frame: Frame, { list, ...options }: OrdersPageData) =>
  ordersScreen(_, frame, { ...options, islands: rowListIslands(list) })
