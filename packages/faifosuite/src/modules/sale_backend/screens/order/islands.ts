import { defineRecordPageIsland } from '../../../../ui/record-islands.tsx'

const orderPageIsland = defineRecordPageIsland({
  kind: 'sale.order',
  client: 'sale-order-modal.mjs',
  export: 'saleOrderPage',
})

export const orderIslands = {
  'sale.order-page': {
    ...orderPageIsland,
    props: { ...orderPageIsland.props, href: 'text' },
    key: ['id', 'href'],
  },
}
