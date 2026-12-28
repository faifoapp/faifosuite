import type { RoomTypeDetail, RoomTypeFormValues } from '../shared/room-type.tsx'
import { integer } from './common.tsx'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import type { PropertyRow } from '../shared/property.tsx'
import type { PolicyRow } from '../shared/catalogue.tsx'
import { text } from '@faifoapp/ketjs'
import { hospitalityAdminPage as adminPage } from '../hospitality-admin-page.tsx'
import { roomTypeDetailScreen } from '../room-type-detail.tsx'

export const defaultRoomTypeValues = (id: string, propertyId: string): RoomTypeFormValues => ({
  id,
  propertyId,
  code: '',
  name: '',
  publicName: null,
  description: null,
  defaultCapacity: 2,
  maxAdults: 2,
  maxChildren: 0,
  maxInfants: 0,
  maxExtraBeds: 0,
  sizeSqm: null,
  viewType: null,
  sharedBathroom: false,
  allowHourly: true,
  allowWeekly: false,
  allowMonthly: false,
  minHourlyHours: 2,
  baseRate: '0',
  color: '#2563eb',
  cancellationPolicyId: null,
  published: false,
})

export const roomTypeFormValues = (
  id: string,
  form: Record<string, string>,
  current: RoomTypeDetail | null = null,
): RoomTypeFormValues => ({
  id,
  expectedVersion: Number(form.expectedVersion ?? 0),
  requestKey: form.requestKey,
  propertyId: form.propertyId?.trim() ?? current?.propertyId ?? '',
  code: form.code?.trim() ?? current?.code ?? '',
  name: form.name?.trim() ?? current?.name ?? '',
  publicName: form.publicName?.trim() || null,
  description: form.description?.trim() || null,
  defaultCapacity: integer(form.defaultCapacity, current?.defaultCapacity ?? 2),
  maxAdults: integer(form.maxAdults, current?.maxAdults ?? 2),
  maxChildren: integer(form.maxChildren, current?.maxChildren ?? 0),
  maxInfants: integer(form.maxInfants, current?.maxInfants ?? 0),
  maxExtraBeds: integer(form.maxExtraBeds, current?.maxExtraBeds ?? 0),
  sizeSqm: form.sizeSqm?.trim() || null,
  viewType: form.viewType?.trim() || null,
  sharedBathroom: form.sharedBathroom === '1',
  allowHourly: form.allowHourly === '1',
  allowWeekly: form.allowWeekly === '1',
  allowMonthly: form.allowMonthly === '1',
  minHourlyHours: integer(form.minHourlyHours, current?.minHourlyHours ?? 2),
  baseRate: form.baseRate?.trim() ?? String(current?.baseRate ?? '0'),
  color: form.color?.trim() || null,
  cancellationPolicyId: form.cancellationPolicyId?.trim() || null,
  published: form.published === '1',
})

export const roomTypeInputErrors = (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  values: RoomTypeFormValues,
): string[] => {
  const decimal = (value: unknown) =>
    /^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(String(value ?? '').trim()) && Number.isFinite(Number(value))
  if (decimal(values.baseRate) && (values.sizeSqm == null || decimal(values.sizeSqm))) return []
  return [ctx.translate(ctx.localeOf(url, req))('hospitality_core.validation.decimal')]
}

export const renderRoomTypeDetail = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  id: string,
  errors: readonly string[] = [],
  attempted?: RoomTypeFormValues,
) => {
  const [roomType, properties, policies] = (await Promise.all([
    ctx.call('hospitality_core.getRoomType', { id }, url, req),
    ctx.call('hospitality_core.listProperties', { includeArchived: true }, url, req),
    ctx.call('hospitality_core.listCancellationPolicies', { includeArchived: true }, url, req),
  ])) as [RoomTypeDetail | null, PropertyRow[], PolicyRow[]]
  if (!roomType) return text('Not found', { status: 404 })
  const lang = ctx.localeOf(url, req)
  const _ = ctx.translate(lang)
  const canSave = await ctx.allows('hospitality_core.saveRoomType', url, req)
  return adminPage(ctx, url, req, {
    title: roomType.name,
    translate: false,
    body: (_, frame) =>
      roomTypeDetailScreen(
        _,
        roomType,
        properties,
        policies,
        lang,
        frame,
        url.searchParams.get('status'),
        errors,
        attempted,
        canSave,
      ),
  })
}
