// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'expense-page.mjs': 'screens/record/view.tsx',
    'expense-settings.mjs': 'screens/settings/view.tsx',
  },
  pages: {
    'expense.client-pages': {
      client: 'expense-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'expenseClientPages',
    },
  },
} as const
