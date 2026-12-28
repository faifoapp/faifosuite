// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'outbox-delivery-modal.mjs': 'screens/outbox/record.tsx',
  },
  pages: {
    'mail-transport.client-pages': {
      client: 'outbox-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'mailTransportClientPages',
    },
  },
} as const
