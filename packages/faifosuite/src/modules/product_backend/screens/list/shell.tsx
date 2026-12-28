import { marked } from 'marked'
import { html, renderIsland, trustedMarkup, type JSXChild, type TemplateResult } from '@faifoapp/ketjs-view'
import type { MenuNode, Translator } from '@faifoapp/ketjs'
import { HelpDrawer, Inline, LinkButton, MarkdownContent } from 'faifo-design'
import { collectionActions, ListPage, shell } from '../../../../ui/page-kit.ts'
import type { Frame } from '../../../../ui/page-kit.ts'
import { productListHelp } from './help.ts'
import { HELP } from '../help-words.ts'
import { productList, productListControls, productListFooter } from './list.tsx'
import { PRODUCT_LIST_KEY } from './paths.ts'
import type { ProductListProps } from './types.ts'

/**
 * The catalogue, in the frame the backend already owns.
 *
 * `ListPage` owns the collection hierarchy (title, create, contributed actions); three
 * islands over one store own everything that changes with the query: the search bar,
 * views and bulk bar in its controls slot, the rows or cards and groups in its body,
 * and the pager in its footer. The server renders them in their loading state only, so
 * a catalogue of ten thousand products costs the page nothing (./list.tsx).
 *
 * The page's guide sits beside it in the content slot, opened from the rail's Help.
 * Compact spacing belongs to ListPage; keep the page a direct child of the backend
 * content pane so that pane does not add a second inset.
 */
export const productsScreen = (
  _: Translator,
  frame: Frame,
  islands: { controls?: JSXChild; body?: JSXChild; footer?: JSXChild } | null,
  extensionActions?: JSXChild,
  lang: 'vi' | 'en' = 'vi',
): TemplateResult => {
  const words = HELP[lang]
  const guide = productListHelp[lang]
  return shell(
    _,
    _('product_backend.screen.title'),
    <>
      <ListPage
        variant="operational"
        frame={frame}
        context={null}
        title={_('product_backend.screen.title')}
        actions={collectionActions(_, frame, extensionActions)}
        controls={islands?.controls}
        body={islands?.body}
        footer={islands?.footer}
      />
      <HelpDrawer
        id="product-list-help"
        label={words.label}
        title={guide.title}
        closeLabel={words.close}
        body={
          <MarkdownContent
            source={guide.source}
            lexer={marked.lexer}
            headingOffset={1}
            labels={{
              diagram: words.diagram,
              table: words.table,
              source: words.source,
              loading: words.loading,
              error: words.error,
            }}
          />
        }
      />
    </>,
    {
      ...frame,
      chrome: null,
      topbar: false,
      ...(frame.applications ? { applications: { ...frame.applications, helpLabel: words.trigger } } : {}),
    },
  )
}

export type ProductsPageData = {
  list: ProductListProps
  importHref: string | null
  /** Markup of the `product_backend:catalogue.actions` joint. */
  extensionActions: string
}

export const productsPageView = (_: Translator, frame: Frame, data: ProductsPageData): TemplateResult => {
  const { createHref } = data.list
  // Three islands over one store, each in its slot of the page (./list.tsx).
  const part = (name: string, controller: typeof productList) =>
    html`${trustedMarkup(renderIsland(name, controller, data.list, { tag: 'div', key: PRODUCT_LIST_KEY }))}`
  return productsScreen(
    _,
    {
      ...frame,
      chrome: createHref ? { create: { label: _('product_backend.create.title'), path: createHref } } : {},
    },
    {
      controls: part('product.template-list-controls', productListControls),
      body: part('product.template-list', productList),
      footer: part('product.template-list-footer', productListFooter),
    },
    <Inline
      items={[
        data.importHref ? (
          <LinkButton href={data.importHref} label={_('product_backend.import.create')} variant="secondary" />
        ) : null,
        data.extensionActions ? html`${trustedMarkup(data.extensionActions)}` : null,
      ]}
    />,
    _.locale === 'en' ? 'en' : 'vi',
  )
}

export type { MenuNode }
