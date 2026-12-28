// What the folio's tables share: their labels and the links between pages.
import { ActionGroup, Button, LinkButton, Text } from 'faifo-design'
import { label, url, type Context, type Page } from '../context.ts'

export const tableLabels = (c: Context, region: string) => ({
  region,
  selectAll: label(c, 'selectAll'),
  selectRow: label(c, 'selectRow'),
  sortedAscending: label(c, 'ascending'),
  sortedDescending: label(c, 'descending'),
  previousPage: label(c, 'previous'),
  nextPage: label(c, 'next'),
  loading: c.t('recordModal.loading'),
  loadError: c.t('recordModal.loadFailed'),
  retry: c.t('recordModal.retry'),
  empty: label(c, 'empty'),
  emptyHint: label(c, 'emptyHint'),
})
export const pagination = (c: Context, key: string, data: Page) => (
  <ActionGroup
    actions={[
      data.page > 1 ? (
        <LinkButton label={label(c, 'previous')} href={url(c, { [key]: String(data.page - 1) })} />
      ) : (
        <Button label={label(c, 'previous')} disabled />
      ),
      <Text>
        {data.page} / {data.pages} · {data.total}
      </Text>,
      data.page < data.pages ? (
        <LinkButton label={label(c, 'next')} href={url(c, { [key]: String(data.page + 1) })} />
      ) : (
        <Button label={label(c, 'next')} disabled />
      ),
    ]}
  />
)
