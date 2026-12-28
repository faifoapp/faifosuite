// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'form-page.mjs': 'form-pages.ts',
    'order-page.mjs': 'screens/order/direct.ts',
    'bom-page.mjs': 'screens/bom/view.tsx',
  },
  pages: {
    'manufacturing.client-pages': {
      client: 'manufacturing-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'manufacturingClientPages',
    },
  },
} as const
