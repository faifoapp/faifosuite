// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'partner-page.mjs': 'screens/partner/page.tsx',
    'partner-address-form.mjs': 'screens/partner/components/address-form.tsx',
  },
  pages: {
    'partner.client-pages': {
      client: 'partner-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'partnerClientPages',
    },
  },
} as const
