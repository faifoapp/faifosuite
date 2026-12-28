import type { Translator } from '@faifoapp/ketjs'
import { html, trustedMarkup, type JSXChild, type TemplateResult } from '@faifoapp/ketjs-view'
import { WorkspacePage, linkButton, shell, type Frame } from '../../../../ui/page-kit.ts'
import { PurchaseOverviewHelp } from './components/help.tsx'
import {
  purchaseOverviewBody,
  type PurchaseOverviewOrder,
  type PurchaseOverviewSetup,
} from './components/body.tsx'

export type { PurchaseOverviewOrder, PurchaseOverviewSetup } from './components/body.tsx'

/**
 * The purchase landing page is a specialized workflow overview, not a record
 * list or an editing form: each card is a distinct operational queue and the
 * primary action hands the reader to the RFQ task surface.
 */
export const purchaseOverviewScreen = (
  _: Translator,
  orders: PurchaseOverviewOrder[],
  frame: Frame,
  locale = '',
  setup?: PurchaseOverviewSetup,
  body?: JSXChild,
): TemplateResult => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  return shell(
    _,
    _('purchase_backend.dashboard.title'),
    <>
      <WorkspacePage
        variant="operational"
        frame={frame}
        title={_('purchase_backend.dashboard.title')}
        actions={
          setup?.createHref
            ? linkButton({
                label: _('purchase_backend.action.createRfq'),
                href: setup.createHref,
                variant: 'primary',
              })
            : undefined
        }
        body={body ?? purchaseOverviewBody(_, orders, locale, setup)}
      />
      <PurchaseOverviewHelp lang={lang} />
    </>,
    { ...frame, topbar: false },
  )
}

/** `body` is the markup of the `purchase_backend:overview.body` joint, which another module may fill. */
export const purchaseOverviewPageView = (
  _: Translator,
  frame: Frame,
  { body, createHref }: { body: string; createHref: string | null },
) =>
  purchaseOverviewScreen(
    _,
    [],
    frame,
    '',
    { pickingTypes: 0, vendors: 0, createHref },
    html`${trustedMarkup(body)}`,
  )
