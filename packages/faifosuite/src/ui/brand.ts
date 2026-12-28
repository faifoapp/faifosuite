import { html } from '@faifoapp/ketjs-view'
import type { ServeContext } from '@faifoapp/ketjs'

/** Resolves `<module>/<file>` to the URL a page loads it from, as `ServeContext.assetUrl` does. */
export type AssetUrl = (path: string) => string

/** The unversioned address, for markup drawn outside a request: previews, tests, the design harness. */
export const plainAssetUrl: AssetUrl = (path) => `/_ket/asset/${path}`

/** The artwork every Suite document carries. */
export type Brand = {
  /** The lockup for a light and for a dark surface. */
  light: string
  dark: string
  /** The tab icon. */
  icon: string
}

const brandOf = (url: AssetUrl): Brand => ({
  light: url('backend/brand/logo-light.png'),
  dark: url('backend/brand/logo-dark.png'),
  icon: url('backend/brand/favicon.png'),
})

export const plainBrand = brandOf(plainAssetUrl)

/** The `backend` module owns the files; a composition without it still signs people in, without artwork. */
export const brandAssets = (ctx: Pick<ServeContext, 'assetUrl' | 'manifest'>): Brand =>
  ctx.manifest.assets.backend ? brandOf(ctx.assetUrl) : plainBrand

/** Shared tab identity for authenticated Suite apps and their sign-in documents. */
export const applicationIcon = (brand: Brand = plainBrand) =>
  html`<link rel="icon" type="image/png" sizes="512x512" href=${brand.icon}>`
