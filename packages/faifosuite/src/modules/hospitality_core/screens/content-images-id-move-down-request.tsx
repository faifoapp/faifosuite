import { moveContentImage } from './request/content.tsx'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import type { RouteEntry } from '@faifoapp/ketjs'

export const hospitalityRequestContentImagesIdMoveDown: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req, params) =>
    moveContentImage(ctx, url, req, params.id, 1)
