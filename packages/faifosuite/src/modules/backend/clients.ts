// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './design/',
  bundles: {
    'client/ket-grid.mjs': '../../ui/client/ket-grid-view.ts',
    'client/relation-select.mjs': 'faifo-design/interactions/relation-select/index.js',
    'client/ket-table.mjs': '../../ui/client/ket-table-view.tsx',
    'client/search-filter.mjs': '../../ui/client/search-filter-view.tsx',
    // A collection's header links, controls, rows and pager: four islands over one paged read.
    'client/row-list.mjs': '../../ui/client/row-list-island.tsx',
    'client/lightbox.mjs': 'faifo-design/interactions/lightbox/index.js',
    'client/backend-shell.mjs': '../../ui/client/table-selection-view.tsx',
  },
  pages: {
    'backend.shell-tools': {
      client: 'client/backend-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'shellTools',
    },
    'backend.client-pages': {
      client: 'client/backend-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'backendClientPages',
    },
  },
} as const
