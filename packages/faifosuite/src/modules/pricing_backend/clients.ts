// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'pricelist-list.mjs': 'screens/pricelists/list.tsx',
    'pricelist-page.mjs': 'screens/pricelist/page.tsx',
  },
  pages: {
    'pricing.client-pages': {
      client: 'pricing-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'pricingClientPages',
    },
  },
} as const
