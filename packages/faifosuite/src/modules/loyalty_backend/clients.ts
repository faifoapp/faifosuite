// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  pages: {
    'loyalty.client-pages': {
      client: 'loyalty-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'loyaltyClientPages',
    },
  },
} as const
