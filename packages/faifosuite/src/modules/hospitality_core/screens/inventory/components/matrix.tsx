import { ActionGroup, Badge, DataMatrix, EmptyState, Link, LinkButton, Stack, Text } from 'faifo-design'
import type { InventoryNight, InventoryRoomType } from '../data.ts'
import type { InventoryParts } from '../page.tsx'
import { inventoryCellId } from '../paths.ts'

/** One night of one room type: what is left, how it was counted and the rules that close it. */
const Night = ({
  t,
  href,
  change,
  type,
  night,
}: InventoryParts & { type: InventoryRoomType; night: InventoryNight }) => (
  <Stack
    gap="compact"
    items={[
      change ? (
        <Link
          id={inventoryCellId(type.id, night.date)}
          label={t('available', { count: night.available })}
          href={href({ dialog: 'rules', roomType: type.id, date: night.date })}
        />
      ) : (
        <Text variant="bodyMd">{t('available', { count: night.available })}</Text>
      ),
      <Text variant="bodySm" tone="muted">
        {t('capacity', { sold: night.sold, total: night.total, blocked: night.blocked })}
      </Text>,
      night.totalManual ? <Badge label={t('manual')} tone="neutral" /> : null,
      night.reconciliation === 'drift' ? (
        <Badge label={t('drift', { expected: night.expectedSold ?? 0, actual: night.sold })} tone="danger" />
      ) : null,
      night.reconciliation === 'retry' ? <Badge label={t('recheck')} tone="warning" /> : null,
      night.stopSell ? <Badge label={t('stopSell')} tone="danger" /> : null,
      night.closedToArrival ? <Badge label={t('closedToArrival')} tone="warning" /> : null,
      night.closedToDeparture ? <Badge label={t('closedToDeparture')} tone="warning" /> : null,
      night.minLos || night.maxLos ? (
        <Text variant="bodySm">{t('nights', { min: night.minLos || 1, max: night.maxLos || 30 })}</Text>
      ) : null,
    ]}
  />
)

/** The week as a grid: a row for each room type, whose name stays while the nights scroll, a column for each night. */
export const InventoryMatrix = (parts: InventoryParts) => {
  const { t, lang, page } = parts
  const { record } = page
  if (!record?.roomTypes.length) return <EmptyState title={t('empty')} message={t('emptyHint')} />
  const format = (date: string) =>
    new Intl.DateTimeFormat(lang, {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
      timeZone: 'UTC',
    }).format(new Date(`${date}T12:00:00Z`))
  return (
    <DataMatrix
      title={`${format(record.from)} – ${format(record.to)}`}
      description={t('matrixHint')}
      label={t('matrix')}
      rowLabel={t('roomTypeId')}
      width="wide"
      columns={record.days.map((date) => ({ id: date, label: format(date) }))}
      rows={record.roomTypes.map((type) => ({
        id: type.id,
        label: type.name,
        description: type.code,
        cells: Object.fromEntries(
          record.days.map((date, index) => [
            date,
            <Night {...parts} type={type} night={type.nights[index]!} />,
          ]),
        ),
      }))}
    />
  )
}

/** The pages of room types, when the property has more than one. */
export const inventoryPager = ({ _, t, href, page: { record } }: InventoryParts) =>
  record && record.pages > 1 ? (
    <Stack
      items={[
        <Text variant="bodySm">
          {t('page', { page: record.page, pages: record.pages, total: record.total })}
        </Text>,
        <ActionGroup
          actions={[
            record.page > 1 ? (
              <LinkButton href={href({ page: record.page - 1 })} label={_('backend.chrome.previous')} />
            ) : null,
            record.page < record.pages ? (
              <LinkButton href={href({ page: record.page + 1 })} label={_('backend.chrome.next')} />
            ) : null,
          ]}
        />,
      ]}
    />
  ) : null
