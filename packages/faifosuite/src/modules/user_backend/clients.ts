// This module's browser bundles, by file name under `assets`. The build compiles them and
// index.ts registers the pages, both from here.
export const clients = {
  assets: './client/',
  bundles: {
    // The user record modal, including the users collection's create action.
    'user-modal.mjs': 'modal/user-modal-view.tsx',
    'role-modal.mjs': 'modal/role-modal-view.tsx',
    // The access-rule record modal, including the rules collection's create action.
    'access-policy-modal.mjs': 'modal/access-policy-modal-view.tsx',
  },
  pages: {
    // The role record modal, including the roles collection's create action.
    'user.client-pages': {
      client: 'user-client-pages.mjs',
      source: 'client-pages.ts',
      export: 'userClientPages',
    },
  },
} as const
