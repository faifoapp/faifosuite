import { Notice, Stack } from 'faifo-design'
import type { InventoryParts } from '../page.tsx'

/** What the last command did, and nights whose count does not match the bookings. */
export const inventoryNotices = ({ t, url, page, errorMessage }: InventoryParts) => {
  const status = url.searchParams.get('status')
  const checked = page.record?.reconciliation
  const notices = [
    page.reconciliationErrors.length ? (
      <Notice
        tone="danger"
        title={t('invalid')}
        message={page.reconciliationErrors.map(errorMessage).join(' ')}
      />
    ) : null,
    status === 'reconciled' ? (
      <Notice tone="positive" title={t('reconciled')} message={t('reconciledHint')} />
    ) : null,
    checked?.drifted ? (
      <Notice tone="danger" title={t('driftTitle', { count: checked.drifted })} message={t('driftHint')} />
    ) : null,
    checked?.retry ? <Notice tone="warning" title={t('recheck')} message={t('recheckHint')} /> : null,
    status === 'saved' ? <Notice tone="positive" title={t('saved')} message={t('savedHint')} /> : null,
  ].filter((notice) => notice !== null)
  return notices.length ? <Stack items={notices} /> : null
}
