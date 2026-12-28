import type { Translator } from '@faifoapp/ketjs'
import { DescriptionList, Surface } from 'faifo-design'
import { formatDateTime } from '../../../../../ui/format.ts'
import type { ManufacturingOrderExecutionRow, ManufacturingOrderWhat } from '../types.ts'

/** What the order makes, and how much of it is made (Q23). */
export const overviewSection = (
  _: Translator,
  row: ManufacturingOrderExecutionRow,
  what: ManufacturingOrderWhat,
  produced: number,
) => (
  <Surface
    title={_('manufacturing_backend.orders.what')}
    body={
      <DescriptionList
        label={_('manufacturing_backend.orders.what')}
        columns={3}
        items={[
          {
            id: 'product',
            label: _('manufacturing_backend.field.product'),
            value: what.product,
          },
          {
            id: 'quantity',
            label: _('manufacturing_backend.field.quantity'),
            value: `${String(row.productQty)} ${what.unit}`,
          },
          {
            id: 'produced',
            label: _('manufacturing_backend.orders.produced'),
            value: `${String(produced)} ${what.unit}`,
          },
          {
            id: 'scheduled',
            label: _('manufacturing_backend.field.scheduledStart'),
            value: what.scheduled
              ? formatDateTime(_.locale, Date.parse(what.scheduled), { dateStyle: 'short' })
              : '—',
          },
        ]}
      />
    }
  />
)
