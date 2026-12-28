// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    // Product detail and creation share the same page runtime.
    'product-template.mjs': 'screens/template/page.tsx',
    'product-variant.mjs': 'screens/variant/page.tsx',
    'attribute-modal.mjs': 'screens/attributes/modal.tsx',
    // The catalogue's list island.
    'product-list.mjs': 'screens/list/list.tsx',
    // The Units of measure list, and a unit's record modal over any admin page.
    'combo-list.mjs': 'screens/combos/list.tsx',
    'catalogue-search.mjs': 'screens/search/list.tsx',
    'import-list.mjs': 'screens/imports/list.tsx',
    'filter-modal.mjs': 'screens/list/filters/modal.tsx',
    'bulk-modal.mjs': 'screens/list/bulk/modal.tsx',
    'import-modal.mjs': 'screens/imports/modal.tsx',
    'combo-modal.mjs': 'screens/combos/modal.tsx',
    'attribute-list.mjs': 'screens/attributes/list.tsx',
    'tag-list.mjs': 'screens/tags/list.tsx',
    'tag-modal.mjs': 'screens/tags/modal.tsx',
    'category-list.mjs': 'screens/categories/list.tsx',
    'category-modal.mjs': 'screens/categories/modal.tsx',
    'uom-list.mjs': 'screens/units/list.tsx',
    // The Variants list.
    'variant-list.mjs': 'screens/variants/list.tsx',
    'uom-modal.mjs': 'screens/units/modal.tsx',
    // Loaded when the template modal opens its Attributes & variants tab.
    'variant-editor.mjs': '../../ui/client/variant-editor-view.tsx',
  },
  pages: {
    'product.client-pages': {
      client: 'product-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'productClientPages',
    },
  },
} as const
