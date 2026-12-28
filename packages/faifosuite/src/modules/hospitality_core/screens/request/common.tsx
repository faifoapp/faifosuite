import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import type { PropertyRow } from '../shared/property.tsx'
import { seeOther } from '../../../backend/forms.ts'
import { dateTimeFormatter } from '@faifoapp/ketjs'
import { dateKeyIn, zonedDateTime } from '../../calendar.ts'

export const GROUP_MESSAGES: Record<string, string> = {
  state: 'stayState',
  accommodationType: 'accommodation',
  scope: 'amenityScope',
  type: 'policy',
}

export const hospitalityGroupLabel = (
  _: Translator,
  key: string,
  value: unknown,
  states = 'stayState',
): string => {
  const raw = value == null ? '' : String(value)
  if (!raw) return _('backend.chrome.groupEmpty')
  const family = key === 'state' ? states : (GROUP_MESSAGES[key] ?? key)
  const message = `hospitality_core.${family}.${raw}`
  return _.resolves(message) ? _(message) : raw
}

export const hospitalitySearchFunctions = {
  apply: 'hospitality_core.applySearchFilter',
  saveFavorite: 'hospitality_core.saveSearchFavorite',
  deleteFavorite: 'hospitality_core.deleteSearchFavorite',
  setDefaultFavorite: 'hospitality_core.setDefaultSearchFavorite',
}

export type OperationResult = {
  ok?: boolean
  inventoryReleased?: number
  errors?: Array<{ field?: string; code?: string; messageKey?: string; params?: Record<string, unknown> }>
}

export const operationErrors = (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  result: OperationResult,
): string[] => {
  const _ = ctx.translate(ctx.localeOf(url, req))
  const errors = result.errors ?? []
  return errors.length
    ? errors.map((error) =>
        error.messageKey ? _(error.messageKey, error.params) : _('hospitality_core.feedback.invalidHint'),
      )
    : [_('hospitality_core.feedback.invalidHint')]
}

export const propertyTimezone = async (
  ctx: ServeContext,
  propertyId: string | undefined,
  url: URL,
  req: Parameters<Route>[1],
): Promise<string> => {
  if (!propertyId) return 'UTC'
  const property = (await ctx.call('hospitality_core.getProperty', { id: propertyId }, url, req)) as {
    timezone?: string
  } | null
  return property?.timezone || 'UTC'
}

export const selectedProperty = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
): Promise<string | undefined> => {
  const selected = url.searchParams.get('property')?.trim()
  if (selected) return selected
  const properties = (await ctx.call('hospitality_core.listProperties', {}, url, req)) as PropertyRow[]
  return properties[0]?.id
}

export const redirected = (
  url: URL,
  state: 'saved' | 'quoted' | 'queued' | 'refreshed' | 'submitted' | 'confirmed' | 'created' | 'invalid',
  values: Record<string, string | undefined> = {},
) => {
  const params = new URLSearchParams(url.searchParams)
  params.set('status', state)
  for (const [key, value] of Object.entries(values)) {
    if (value) params.set(key, value)
    else params.delete(key)
  }
  return seeOther(`${url.pathname}?${params.toString()}`)
}

export const modalHref = (url: URL, open: boolean, remove: readonly string[] = []): string => {
  const params = new URLSearchParams(url.searchParams)
  if (open) params.set('create', '1')
  else params.delete('create')
  params.delete('status')
  if (!open) params.delete('preview')
  for (const key of remove) params.delete(key)
  const query = params.toString()
  return `${url.pathname}${query ? `?${query}` : ''}`
}

export const modalAction = (url: URL): string => {
  const params = new URLSearchParams(url.searchParams)
  params.set('create', '1')
  return `${url.pathname}?${params.toString()}`
}

export const modalErrors = (url: URL, _: Translator): readonly string[] | undefined =>
  url.searchParams.get('status') === 'invalid' ? [_('hospitality_core.feedback.invalid')] : undefined

export const modalValues = (url: URL, keys: readonly string[]): Record<string, string> =>
  Object.fromEntries(
    keys.flatMap((key) => (url.searchParams.has(key) ? [[key, url.searchParams.get(key)!]] : [])),
  )

export const modalResultRedirect = (
  url: URL,
  ok: boolean,
  success: 'saved' | 'created',
  values: Record<string, string | undefined> = {},
  removeOnSuccess: readonly string[] = [],
) => {
  const params = new URLSearchParams(url.searchParams)
  if (ok) params.delete('create')
  else params.set('create', '1')
  params.set('status', ok ? success : 'invalid')
  for (const [key, value] of Object.entries(values)) {
    if (value) params.set(key, value)
    else params.delete(key)
  }
  if (ok) for (const key of removeOnSuccess) params.delete(key)
  return seeOther(`${url.pathname}?${params.toString()}`)
}

export const integer = (value: string | undefined, fallback = 0): number => {
  const parsed = Number(value ?? fallback)
  return Number.isInteger(parsed) ? parsed : -1
}

export const localDateTime = (value: Date, timezone: string): string => {
  const parts = Object.fromEntries(
    dateTimeFormatter('en', {
      timeZone: timezone,
      hourCycle: 'h23',
      hour: '2-digit',
      minute: '2-digit',
    })
      .formatToParts(value)
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  )
  return `${dateKeyIn(value, timezone)}T${parts.hour}:${parts.minute}`
}

export const instantFromLocal = (value: string | undefined, timezone: string): string | null => {
  const matched = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(String(value ?? ''))
  if (!matched) return null
  const hour = Number(matched[2])
  const minute = Number(matched[3])
  if (hour > 23 || minute > 59) return null
  const instant = zonedDateTime(matched[1]!, hour, minute, timezone)
  if (!Number.isFinite(instant.getTime()) || localDateTime(instant, timezone) !== value) return null
  return instant.toISOString()
}
