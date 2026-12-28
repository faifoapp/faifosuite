// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'pos-record-pages.mjs': 'record-pages.ts',
  },
  pages: {
    'pos.client-pages': {
      client: 'pos-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'posClientPages',
    },
  },
} as const
