import { text } from '@faifoapp/ketjs'
import type { Req } from '../backend/screen.ts'

const crossSite = (req: Req): boolean => {
  const origin = req.headers.origin as string | undefined
  if (!origin) return false
  try {
    return new URL(origin).host !== String(req.headers.host ?? '')
  } catch {
    return true
  }
}

/** Refuses anything but a post from this site; null when the request may go on. */
export const onlyPost = (req: Req) =>
  req.method !== 'POST'
    ? text('POST', { status: 405 })
    : crossSite(req)
      ? text('Forbidden', { status: 403 })
      : null
