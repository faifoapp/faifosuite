import type { CatalogueSource } from './source.ts'

// Screens only: every read and write is a website_retail function, declared by the deployment.
export const permissions = {
  posture: 'projection/bridge',
  bundles: [],
  functions: {},
  exemptions: {},
} satisfies CatalogueSource
