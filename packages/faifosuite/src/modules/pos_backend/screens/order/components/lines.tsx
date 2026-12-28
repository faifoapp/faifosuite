import { DataTable } from 'faifo-design'

/** One line of an order, its numbers already in the reader's marks. */
export type PosOrderLine = {
  id: string
  product: string
  qty: string
  uom: string
  price: string
  discount: string
  subtotal: string
}

export const OrderLines = ({ t, rows }: { t: (key: string) => string; rows: readonly PosOrderLine[] }) => (
  <DataTable
    rows={rows}
    id={(row) => row.id}
    label={t('pos_backend.lines.title')}
    responsive="scroll"
    emptyTitle={t('pos_backend.lines.empty')}
    emptyMessage={t('pos_backend.lines.emptyHint')}
    columns={[
      {
        key: 'product',
        label: t('pos_backend.field.product'),
        priority: 'primary',
        cell: (row) => row.product,
      },
      {
        key: 'qty',
        label: t('pos_backend.field.qty'),
        align: 'end',
        kind: 'number',
        cell: (row) => row.qty,
      },
      { key: 'uom', label: t('pos_backend.field.uom'), cell: (row) => row.uom },
      {
        key: 'price',
        label: t('pos_backend.field.priceUnit'),
        align: 'end',
        kind: 'currency',
        cell: (row) => row.price,
      },
      {
        key: 'discount',
        label: t('pos_backend.field.discount'),
        align: 'end',
        kind: 'number',
        cell: (row) => row.discount,
      },
      {
        key: 'subtotal',
        label: t('pos_backend.field.subtotal'),
        align: 'end',
        kind: 'currency',
        cell: (row) => row.subtotal,
      },
    ]}
  />
)
