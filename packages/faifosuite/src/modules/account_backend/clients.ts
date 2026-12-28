// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'accounting-record-modals.mjs': 'record-modals.ts',
    // What another module's Accounting pages take from FaifoSuite, so the browser holds one copy.
    'accounting-page-parts.mjs': 'page-parts.ts',
  },
  pages: {
    'account_backend.client-pages': {
      client: 'accounting-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'accountingClientPages',
    },
    'account_backend.filter-search': {
      client: 'accounting-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'accountingFilterSearch',
    },
    'account.document-pages': {
      client: 'document-client-pages.mjs',
      source: 'document-client-pages.ts',
      export: 'documentClientPages',
    },
    'account.document-form-sessions': {
      client: 'document-client-pages.mjs',
      source: 'document-client-pages.ts',
      export: 'documentFormSessions',
    },
  },
} as const
