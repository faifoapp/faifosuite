// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'attendance-period-panel.mjs': 'screens/period/panel.tsx',
    'attendance-my-work-panel.mjs': 'screens/my-work/panel.tsx',
  },
  pages: {
    'attendance.client-pages': {
      client: 'attendance-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'attendanceClientPages',
    },
  },
} as const
