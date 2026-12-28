import type { Translator } from '@faifoapp/ketjs'
import { html, trustedMarkup, type JSXChild, type TemplateResult } from '@faifoapp/ketjs-view'
import { shell } from '../../../../ui/page-kit.ts'
import type { Frame } from '../../../../ui/page-kit.ts'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import { SaleOrderHelp, type SaleOrderPaymentHelpPermissions } from './help.tsx'

/**
 * A quotation or order's own page. The `sale.order-page` island is the whole page: it
 * renders the RecordPage, its title and actions, so the shell adds no top bar or title of
 * its own (see screens/order/page.tsx). The page's guide sits beside it in the content
 * slot, opened from the rail's Help or the page's own Help button.
 */
export const orderPageScreen = (
  _: Translator,
  title: string,
  island: JSXChild,
  frame: Frame,
  lang: 'vi' | 'en',
  paymentHelp?: SaleOrderPaymentHelpPermissions,
): TemplateResult =>
  shell(
    _,
    title,
    <>
      {island}
      <SaleOrderHelp lang={lang} paymentHelp={paymentHelp} />
    </>,
    {
      ...frame,
      topbar: false,
      titled: false,
      ...(frame.applications
        ? { applications: { ...frame.applications, helpLabel: HELP[lang].trigger } }
        : {}),
    },
  )

/** `island` is the markup of the `sale_backend:order.page` joint, which another module may fill. */
export type OrderPageData = {
  title: string
  island: string
  lang: 'vi' | 'en'
  paymentHelp?: SaleOrderPaymentHelpPermissions
}

export const orderPageView = (
  _: Translator,
  frame: Frame,
  { title, island, lang, paymentHelp }: OrderPageData,
) => orderPageScreen(_, title, html`${trustedMarkup(island)}`, frame, lang, paymentHelp)
