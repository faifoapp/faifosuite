import type { Translator } from '@faifoapp/ketjs'
import { html, trustedMarkup } from '@faifoapp/ketjs-view'
import { shell, type Frame } from '../../../../ui/page-kit.ts'

/**
 * `island` is the markup of the `purchase_backend:order.page` joint. It renders the whole
 * RecordPage, its title and actions, so the shell adds no top bar or title of its own.
 */
export const purchaseOrderPageView = (
  _: Translator,
  frame: Frame,
  { title, island }: { title: string; island: string },
) => shell(_, title, html`${trustedMarkup(island)}`, { ...frame, topbar: false, titled: false })
