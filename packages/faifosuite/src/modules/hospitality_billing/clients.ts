// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'charge-rule-modal.mjs': 'screens/charge-rule-modal.tsx',
    'billing-book.mjs': 'collections/billing-book.tsx',
  },
  pages: {
    'hospitality-billing.client-pages': {
      client: 'hospitality-billing-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'hospitalityBillingClientPages',
    },
  },
} as const
