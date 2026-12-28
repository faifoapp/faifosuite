// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'promotion-page.mjs': 'screens/record/view.tsx',
    'promotion-list.mjs': 'screens/list/components/list.tsx',
  },
  pages: {
    'promotion.client-pages': {
      client: 'promotion-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'promotionClientPages',
    },
  },
} as const
