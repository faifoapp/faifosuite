// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    'desk-booking-page.mjs': 'records/desk-booking-page.tsx',
    'folio-page.mjs': 'screens/folio/page.tsx',
    'reservation-page.mjs': 'records/reservation-page.tsx',
    'cleaning-task-page.mjs': 'records/cleaning-task-page.tsx',
    'service-unit.mjs': 'records/service-unit.tsx',
    'room-plan.mjs': 'plan/room-plan.tsx',
    'collection.mjs': 'collections/view.tsx',
    'reservation-book.mjs': 'collections/reservation-book.tsx',
    'stay-book.mjs': 'collections/stay-book.tsx',
    'folio-book.mjs': 'collections/folio-book.tsx',
    'catalogue-modal.mjs': 'records/catalogue-modal.tsx',
  },
  pages: {
    'hospitality.client-pages': {
      client: 'hospitality-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'hospitalityClientPages',
    },
  },
} as const
