// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'sale-variant-matrix.mjs': 'screens/catalogue/components/matrix-view.tsx',
    'sale-catalogue.mjs': '../../ui/client/sale-catalogue-view.tsx',
    'sale-customer-warning.mjs': 'warnings/components/customer-warning.tsx',
    'sale-customer-list.mjs': 'screens/customers/list/components/list.tsx',
    'sale-customer-page.mjs': 'screens/customers/record/page.tsx',
    'sale-warning-preview.mjs': 'warnings/components/warning-preview.tsx',
    'sales-configuration-page.mjs': 'screens/configuration/view.tsx',
    'sale-overview.mjs': 'screens/overview/view.tsx',
    'sale-collections.mjs': 'screens/collections/workspace/view.tsx',
    'sale-analysis.mjs': 'screens/analysis/view.tsx',
    'sale-product-analysis.mjs': 'screens/product-analysis/view.tsx',
    'sale-tag-list.mjs': 'screens/tags/components/list.tsx',
    'sale-tag-modal.mjs': 'screens/tags/components/modal.tsx',
    'sale-payment-method-modal.mjs': 'screens/payment-methods/components/modal.tsx',
    'sale-team-list.mjs': 'screens/teams/components/list.tsx',
    'sale-team-modal.mjs': 'screens/teams/components/modal.tsx',
    'sale-policy-list.mjs': 'screens/policies/components/list.tsx',
    'sale-policy-modal.mjs': 'screens/policies/components/modal.tsx',
    'sale-order-modal.mjs': 'screens/order/page.tsx',
  },
  pages: {
    'sale.client-pages': {
      client: 'sales-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'salesClientPages',
    },
  },
} as const
