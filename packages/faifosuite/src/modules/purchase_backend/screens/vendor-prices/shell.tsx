import type { Translator } from '@faifoapp/ketjs'
import { html, trustedMarkup, type TemplateResult } from '@faifoapp/ketjs-view'
import { Stack } from 'faifo-design'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { modalWorkspace } from '../../../../ui/modal.tsx'
import { collectionActions, ListPage, shell, type Frame } from '../../../../ui/page-kit.ts'
import { rowListIslands } from '../../../../ui/row-list-islands.ts'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import { missingSetup, rejection } from '../shared.tsx'
import { VendorPricelistHelp } from './components/help.tsx'
import { billingPolicyModal, type BillingPolicyForm } from './components/policy.tsx'

export type VendorPricesPageData = {
  rows: RowListProps
  /** The open billing policy form: its picker comes as the relation joint's markup. */
  policy: (Omit<BillingPolicyForm, 'control' | 'invalid'> & { control: string }) | null
  invalid: string | null
  setup: { pickingTypes: number; vendors: number }
}

/** The vendor prices: title and actions, any notice, then the islands that read the rest. */
export const vendorPricesPageView = (
  _: Translator,
  frame: Frame,
  data: VendorPricesPageData,
): TemplateResult => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const islands = rowListIslands(data.rows)
  const title = _('purchase_backend.pricelists.title')
  const notices = [data.policy ? null : rejection(_, data.invalid), missingSetup(_, data.setup)].filter(
    (notice) => notice !== null,
  )
  const workspace = shell(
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
        body={notices.length ? <Stack items={[...notices, islands.body]} /> : islands.body}
        footer={islands.footer}
      />
      <VendorPricelistHelp lang={lang} />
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
  return data.policy
    ? modalWorkspace(
        workspace,
        billingPolicyModal(_, {
          ...data.policy,
          control: html`${trustedMarkup(data.policy.control)}`,
          invalid: data.invalid,
        }),
      )
    : workspace
}
