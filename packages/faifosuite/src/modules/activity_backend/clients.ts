// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: '../../ui/client/',
  bundles: {
    'activity-mine-modal.mjs': 'screens/mine/record.tsx',
    'activity-bundle.mjs': '../../ui/client/activity-entry.mjs',
  },
  pages: {
    'activity.client-pages': {
      client: 'activity-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'activityClientPages',
    },
  },
} as const
