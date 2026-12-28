import { html, renderIsland, trustedMarkup, type TemplateResult } from '@faifoapp/ketjs-view'
import {
  ROW_LIST_KEY,
  rowList,
  rowListControls,
  rowListFooter,
  rowListHeader,
  type RowListProps,
} from './client/row-list-island.tsx'

/** The islands of one collection, for ListPage's `headerActions`, `controls`, `body` and `footer`. */
export const rowListIslands = (
  props: RowListProps,
): {
  header: TemplateResult | null
  controls: TemplateResult
  body: TemplateResult
  footer: TemplateResult
} => {
  const part = (name: string, controller: typeof rowList) =>
    html`${trustedMarkup(renderIsland(name, controller, props, { tag: 'div', key: ROW_LIST_KEY }))}`
  return {
    header: props.headerLinks?.length ? part('backend.row-list-header', rowListHeader) : null,
    controls: part('backend.row-list-controls', rowListControls),
    body: part('backend.row-list', rowList),
    footer: part('backend.row-list-footer', rowListFooter),
  }
}
