// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'supplier-import-modal.mjs': 'screens/supplier-import/modal.tsx',
    'bill-grid-modal.mjs': 'screens/bill-lines/modal.tsx',
    'vendor-pricelist-page.mjs': 'screens/vendor-price/page.tsx',
    'purchase-order-modal.mjs': 'screens/order/page.tsx',
    'purchase-configuration-page.mjs': 'screens/configuration/page.tsx',
  },
  pages: {
    'purchase.client-pages': {
      client: 'purchase-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'purchaseClientPages',
    },
  },
} as const
