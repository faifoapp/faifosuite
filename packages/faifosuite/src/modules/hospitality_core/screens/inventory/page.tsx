import type { Translator } from '@faifoapp/ketjs'
import { ActionGroup, Button, LinkButton, Stack } from 'faifo-design'
import type { ClientPageView } from '../../../../ui/client-page.ts'
import { ConfirmForm } from '../../../../ui/confirm-form.tsx'
import { WorkspaceScreen } from '../../../../ui/page-kit.ts'
import { InventoryMatrix, inventoryPager } from './components/matrix.tsx'
import { inventoryNotices } from './components/notices.tsx'
import { InventoryRulesDialog } from './components/rules-dialog.tsx'
import { InventoryToolbar } from './components/toolbar.tsx'
import type { InventoryError, InventoryPage } from './data.ts'
import { inventoryLinks, inventoryUrl, wantsRulesDialog, type InventoryLinks } from './paths.ts'

const RECONCILE_FORM = 'inventory-reconcile-form'

/** What every part of the page draws with. */
export type InventoryParts = {
  _: Translator
  /** The page's own words. */
  t: (key: string, params?: Record<string, string | number>) => string
  lang: 'vi' | 'en'
  url: URL
  href: InventoryLinks
  page: InventoryPage
  /** Rules can be changed here: the reader may, and the property is still in use. */
  change: boolean
  errorMessage: (error: InventoryError) => string
}

/** Rooms left to sell by night and room type, drawn the same by the server and the client. */
export const inventoryPageView: ClientPageView<InventoryPage> = (_, frame, page) => {
  const { record, canReconcile } = page
  const url = inventoryUrl(page.address)
  const parts: InventoryParts = {
    _,
    t: (key, params) => _(`hospitality_core.inventoryWorkbench.${key}`, params),
    lang: frame.locale === 'en' ? 'en' : 'vi',
    url,
    href: inventoryLinks(url, record),
    page,
    change: page.canChange && record?.property.active === true,
    errorMessage: (error) => _(error.messageKey ?? `hospitality_core.validation.${error.code}`, error.params),
  }
  const { t, href, change } = parts
  return WorkspaceScreen({
    translator: _,
    frame,
    title: _('hospitality_core.screen.inventory.title'),
    controls: <InventoryToolbar {...parts} />,
    actions: record ? (
      <ActionGroup
        actions={[
          canReconcile ? <Button label={t('reconcile')} type="submit" form={RECONCILE_FORM} /> : null,
          change && record.roomTypes.length ? (
            <LinkButton
              id="inventory-change"
              label={t('change')}
              href={href({ dialog: 'rules' })}
              variant="primary"
            />
          ) : null,
        ]}
      />
    ) : null,
    body: (
      <Stack
        items={[
          canReconcile && record ? (
            <ConfirmForm
              id={RECONCILE_FORM}
              action={href({ action: 'reconcile' })}
              fields={{
                propertyId: record.property.id,
                from: record.from,
                page: String(record.page),
                requestKey: page.requestKeys.reconcile,
              }}
            />
          ) : null,
          inventoryNotices(parts),
          <InventoryMatrix {...parts} />,
          inventoryPager(parts),
          change && record && (page.draft || wantsRulesDialog(url)) ? (
            <InventoryRulesDialog {...parts} record={record} />
          ) : null,
        ]}
      />
    ),
  })
}
