import { replenishmentIslands } from './screens/replenishment/islands.ts'
import { forecastIslands } from './screens/forecast/islands.ts'
import { valuationIslands } from './screens/valuation/islands.ts'
import { stockReportIslands } from './screens/reports/islands.ts'
import { scrapIslands } from './screens/scraps/islands.ts'
import { landedCostIslands } from './screens/landed-costs/islands.ts'
import { deliveryIslands } from './screens/delivery/islands.ts'
import { countIslands } from './screens/counts/islands.ts'
import { stockSearchIslands } from './screens/search/islands.ts'
import { defineRecordModalIsland, defineRecordPageIsland } from '../../ui/record-islands.tsx'
import { defineIsland, html, signal } from '@faifoapp/ketjs-view'
import { createStockEditorStatusView } from './client/editor-view.mjs'
import { transferPage, type TransferPageProps } from './screens/transfer/record.tsx'

const runtime = { html, signal }

type StockEditorProps = { identity: string; pickingId?: string; lotId?: string; lang?: string }
const transferPageIsland = defineRecordPageIsland({
  kind: 'stock.transfer',
  client: 'stock-transfer-modal.mjs',
  export: 'transferPage',
})

export const islands = {
  ...replenishmentIslands,
  ...forecastIslands,
  ...valuationIslands,
  ...stockReportIslands,
  ...scrapIslands,
  ...landedCostIslands,
  ...deliveryIslands,
  ...countIslands,
  ...stockSearchIslands,
  'stock.replenishment-page': defineRecordPageIsland({
    kind: 'stock.replenishment',
    client: 'stock-configuration-modal.mjs',
    export: 'replenishmentPage',
  }),
  'stock.lot-page': defineRecordPageIsland({
    kind: 'stock.lot',
    client: 'stock-configuration-modal.mjs',
    export: 'lotPage',
  }),
  'stock.transfer-page': {
    ...transferPageIsland,
    props: { ...transferPageIsland.props, href: 'text' as const, preview: 'json?' as const },
    key: ['id', 'href'],
    view: (props: TransferPageProps) => transferPage(props),
  },
  'stock.transfer-workspace': {
    client: 'stock-transfer-modal.mjs',
    export: 'transferWorkspace',
    view: () => () => html``,
  },
  // K64: a landed cost's own page (`/admin/stock/landed-costs/{id}`, `new` to create).
  'stock.landed-cost-page': defineRecordPageIsland({
    kind: 'stock.landedCost',
    client: 'stock-landed-cost.mjs',
    export: 'landedCostPage',
  }),
  // K46, K47: a shipment's and a carrier statement's own pages.
  'stock.shipment-page': defineRecordPageIsland({
    kind: 'stock.shipment',
    client: 'stock-shipment.mjs',
    export: 'shipmentPage',
  }),
  'stock.delivery-statement-page': defineRecordPageIsland({
    kind: 'stock.deliveryStatement',
    client: 'stock-delivery-statement.mjs',
    export: 'deliveryStatementPage',
  }),
  'stock.lot-modal': defineRecordModalIsland({
    kind: 'stock.lot',
    client: 'stock-configuration-modal.mjs',
    export: 'lotModal',
  }),
  'stock.route-modal': defineRecordModalIsland({
    kind: 'stock.route',
    client: 'stock-configuration-modal.mjs',
    export: 'stockRouteModal',
  }),
  'stock.replenishment-modal': defineRecordModalIsland({
    kind: 'stock.replenishment',
    client: 'stock-configuration-modal.mjs',
    export: 'replenishmentModal',
  }),
  'stock.scrap-page': defineRecordPageIsland({
    kind: 'stock.scrap',
    client: 'stock-scrap-modal.mjs',
    export: 'scrapPage',
  }),
  'stock.count-session-page': defineRecordPageIsland({
    kind: 'stock.countSession',
    client: 'stock-count-session-modal.mjs',
    export: 'countSessionPage',
  }),
  'stock.scrap-modal': defineRecordModalIsland({
    kind: 'stock.scrap',
    client: 'stock-scrap-modal.mjs',
    export: 'scrapModal',
  }),
  'stock.count-session-modal': defineRecordModalIsland({
    kind: 'stock.countSession',
    client: 'stock-count-session-modal.mjs',
    export: 'countSessionModal',
  }),
  'stock.count-modal': defineRecordModalIsland({
    kind: 'stock.count',
    client: 'inventory-count-modal.mjs',
    export: 'inventoryCountModal',
  }),
  // K45: a carrier's record, from Settings › Inventory › Carriers.
  'stock.carrier-modal': defineRecordModalIsland({
    kind: 'stock.carrier',
    client: 'stock-configuration-modal.mjs',
    export: 'carrierModal',
  }),
  'stock.warehouse-modal': defineRecordModalIsland({
    kind: 'stock.warehouse',
    client: 'stock-configuration-modal.mjs',
    export: 'warehouseModal',
  }),
  'stock.location-modal': defineRecordModalIsland({
    kind: 'stock.location',
    client: 'stock-configuration-modal.mjs',
    export: 'locationModal',
  }),
  'stock.picking-type-modal': defineRecordModalIsland({
    kind: 'stock.pickingType',
    client: 'stock-configuration-modal.mjs',
    export: 'pickingTypeModal',
  }),
  'stock.editor': defineIsland<StockEditorProps>()({
    props: { identity: 'text', pickingId: 'id?', lotId: 'id?', lang: 'text?' },
    key: ['identity'],
    view: (props) => createStockEditorStatusView(runtime, props),
  }),
}
