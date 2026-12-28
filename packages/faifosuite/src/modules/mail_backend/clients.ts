// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: '../../ui/client/',
  bundles: {
    'mail-notification-modal.mjs': 'screens/inbox/record.tsx',
    'mail-mark-all.mjs': 'screens/inbox/mark-all.tsx',
    'mail-bundle.mjs': '../../ui/client/mail-entry.mjs',
  },
  pages: {
    'mail.client-pages': {
      client: 'mail-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'mailClientPages',
    },
  },
} as const
