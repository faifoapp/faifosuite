// What the native forms of a pricelist share: they still work without the page's script.
import { inLocale } from '../backend/screen.ts'
import type { Req } from '../backend/screen.ts'

export const crossSite = (req: Req): boolean => {
  const origin = req.headers.origin as string | undefined
  if (!origin) return false
  try {
    return new URL(origin).host !== String(req.headers.host ?? '')
  } catch {
    return true
  }
}

export const validCreateId = (value?: string): value is string =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)

export const errorsOf = (result: unknown): string[] =>
  ((result as { errors?: unknown[] } | null)?.errors ?? []).map((error) => {
    if (typeof error === 'string') return error
    const row = error as { field?: unknown; message?: unknown; code?: unknown }
    const message = String(row.message ?? row.code ?? 'invalid')
    return row.field ? `${String(row.field)}: ${message}` : message
  })

export const pathWith = (url: URL, path: string, values: Record<string, string> = {}): string => {
  const target = new URL(inLocale(url, path), url)
  for (const [key, value] of Object.entries(values)) target.searchParams.set(key, value)
  return `${target.pathname}${target.search}`
}
