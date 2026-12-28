// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'hr-employee-modal.mjs': 'screens/employees/record.tsx',
    'hr-leave-modal.mjs': 'screens/leaves/record.tsx',
    'hr-roster-panel.mjs': 'screens/roster/panel.tsx',
  },
  pages: {
    'hr.client-pages': { client: 'hr-client-pages.mjs', source: 'client-pages.ts', export: 'hrClientPages' },
  },
} as const
