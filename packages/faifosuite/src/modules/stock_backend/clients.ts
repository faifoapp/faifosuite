// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'stock-transfer-modal.mjs': 'screens/transfer/record.tsx',
    'stock-scrap-modal.mjs': 'screens/scrap/record.tsx',
    'stock-landed-cost.mjs': 'screens/landed-cost/record.tsx',
    'stock-shipment.mjs': 'screens/shipment/record.tsx',
    'stock-delivery-statement.mjs': 'screens/delivery-statement/record.tsx',
    'stock-count-session-modal.mjs': 'screens/count/record.tsx',
    'inventory-count-modal.mjs': 'screens/inventory/record.tsx',
    'stock-configuration-modal.mjs': 'screens/configuration/record.tsx',
    'replenishment-list.mjs': 'screens/replenishment/list.tsx',
    'forecast-list.mjs': 'screens/forecast/list.tsx',
    'valuation-list.mjs': 'screens/valuation/list.tsx',
    'stock-report-list.mjs': 'screens/reports/list.tsx',
    'scrap-list.mjs': 'screens/scraps/list.tsx',
    'landed-cost-list.mjs': 'screens/landed-costs/list.tsx',
    'delivery-list.mjs': 'screens/delivery/list.tsx',
    'count-list.mjs': 'screens/counts/list.tsx',
    // K55: Search in Stock.
    'stock-search.mjs': 'screens/search/list.tsx',
  },
  pages: {
    'stock.client-pages': {
      client: 'stock-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'stockClientPages',
    },
  },
} as const
