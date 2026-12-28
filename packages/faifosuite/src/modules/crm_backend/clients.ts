// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    // The CRM sales screens: one island draws each of them whole.
    'crm-sales-screen.mjs': 'sales/client-entry.ts',
    'crm-import.mjs': 'import-client-entry.ts',
  },
  pages: {
    'crm.client-pages': {
      client: 'crm-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'crmClientPages',
    },
    'crm.import-client-pages': {
      client: 'crm-import-client-pages.mjs',
      source: 'crm-import-client-pages.ts',
      export: 'crmImportClientPages',
    },
  },
} as const
