// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'template-page.mjs': 'screens/record/view.tsx',
    'template-list.mjs': 'screens/list/components/list.tsx',
  },
  pages: {
    'template.client-pages': {
      client: 'template-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'templateClientPages',
    },
  },
} as const
