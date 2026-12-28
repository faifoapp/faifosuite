// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'oauth-provider-modal.mjs': 'screens/providers/record.tsx',
    'oauth-identity-modal.mjs': 'screens/identities/record.tsx',
  },
  pages: {
    'oauth.client-pages': {
      client: 'oauth-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'oauthClientPages',
    },
  },
} as const
