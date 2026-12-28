import { randomUUID } from 'node:crypto'
import { text, type Route, type RouteEntry, type ServeContext } from '@faifoapp/ketjs'
import { formRefusal, readForm, seeOther, type FormRefusal } from '../../../backend/forms.ts'
import { hospitalityClientPage } from '../hospitality-admin-page.tsx'
import { operationErrors } from '../request/common.tsx'
import type { OperationResult } from '../request/common.tsx'
import type { BuildingDetail, FloorDetail } from '../shared/location.tsx'
import { hospitalityScopedHref } from '../scoped-href.ts'
import type { LocationKind, LocationPage } from './data.ts'
import { locationForm, locationFormData, locationPath, type LocationValues } from './form.ts'
import { LOCATION_WORDS, locationPageView } from './page.tsx'

type Req = Parameters<Route>[1]
type Refused = { errors: string[]; values?: LocationValues; refusal?: FormRefusal }

const COMMANDS = {
  building: {
    get: 'hospitality_core.getBuilding',
    save: 'hospitality_core.saveBuilding',
    archive: 'hospitality_core.archiveBuilding',
  },
  floor: {
    get: 'hospitality_core.getFloor',
    save: 'hospitality_core.saveFloor',
    archive: 'hospitality_core.archiveFloor',
  },
} as const

const readLocation = (ctx: ServeContext, url: URL, req: Req, kind: LocationKind, id: string) =>
  ctx.call(COMMANDS[kind].get, { id }, url, req) as Promise<BuildingDetail | FloorDetail | null>

const active = (rows: ReadonlyArray<{ active: boolean }> | undefined) =>
  rows?.filter((row) => row.active).length ?? 0

/** Draw a location, for a visit or for a refused command. */
const answer = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  kind: LocationKind,
  id: string,
  refused: Refused = { errors: [] },
) => {
  const row = await readLocation(ctx, url, req, kind, id)
  if (!row) return text('Not found', { status: 404 })
  const locale = ctx.localeOf(url, req)
  const [canSave, canLifecycle] = await Promise.all([
    ctx.allows(COMMANDS[kind].save, url, req),
    ctx.allows(COMMANDS[kind].archive, url, req),
  ])
  const property = {
    id: row.propertyId,
    name: row.property?.name ?? row.property?.code ?? row.propertyId,
    version: row.property?.version ?? 0,
  }
  return hospitalityClientPage(ctx, url, req, {
    title: row.name,
    translate: false,
    words: LOCATION_WORDS,
    view: locationPageView,
    prepare: (_): LocationPage => ({
      kind,
      address: url.pathname + url.search,
      locale,
      id: row.id,
      code: row.code,
      name: row.name,
      active: row.active,
      version: row.version ?? 0,
      property,
      ...('buildingId' in row ? { building: row.building?.name ?? row.buildingId } : {}),
      activeFloors: 'floors' in row ? active(row.floors) : 0,
      activeRooms: active(row.rooms),
      contents: 'floors' in row ? { floors: row.floors } : { rooms: row.rooms },
      form: locationFormData(
        _,
        kind,
        refused.values ?? {
          id: row.id,
          propertyId: row.propertyId,
          ...('buildingId' in row ? { buildingId: row.buildingId } : {}),
          code: row.code,
          name: row.name,
          sequence: row.sequence,
          expectedVersion: row.version ?? 0,
          expectedPropertyVersion: property.version,
        },
        url,
        locale,
        canSave,
        refused.refusal,
      ),
      errors: refused.errors,
      ...(canLifecycle ? { lifecycleKey: randomUUID() } : {}),
    }),
  })
}

/** Show a building or a floor, and save its name and order. */
const recordRoute =
  (kind: LocationKind): RouteEntry =>
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    const id = params.id!
    if (req.method === 'GET') return answer(ctx, url, req, kind, id)
    if (req.method !== 'POST') return text('GET or POST', { status: 405 })
    if (!(await ctx.allows(COMMANDS[kind].save, url, req))) return text('Forbidden', { status: 403 })
    const current = await readLocation(ctx, url, req, kind, id)
    if (!current) return text('Not found', { status: 404 })
    const locale = ctx.localeOf(url, req)
    const _ = ctx.translate(locale)
    const form = await readForm(req)
    const typed: LocationValues = {
      id,
      propertyId: form.propertyId?.trim() ?? current.propertyId,
      ...('buildingId' in current ? { buildingId: form.buildingId?.trim() ?? current.buildingId } : {}),
      code: form.code?.trim() ?? current.code,
      name: form.name ?? current.name,
      sequence: form.sequence ?? current.sequence,
      expectedVersion: Number(form.expectedVersion ?? 0),
      expectedPropertyVersion: Number(form.expectedPropertyVersion ?? 0),
      requestKey: form.requestKey,
    }
    const refusal = formRefusal(_)
    const checked = refusal.check(locationForm, { name: typed.name, sequence: typed.sequence })
    if (!checked)
      return answer(ctx, url, req, kind, id, {
        errors: [_('hospitality_core.feedback.invalidHint')],
        values: typed,
        refusal,
      })
    const values = { ...typed, name: checked.name, sequence: checked.sequence ?? current.sequence }
    const result = (await ctx.call(COMMANDS[kind].save, values, url, req)) as OperationResult
    if (!result.ok)
      return answer(ctx, url, req, kind, id, {
        errors: operationErrors(ctx, url, req, result),
        values: typed,
      })
    const query = new URLSearchParams({ status: 'saved', lang: locale })
    return seeOther(hospitalityScopedHref(url, `${url.pathname}?${query.toString()}`))
  }

/** Archive or restore a building or a floor, against the versions its page was read at. */
const lifecycleRoute =
  (kind: LocationKind): RouteEntry =>
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    const id = params.id!
    if (req.method !== 'POST') return text('POST', { status: 405 })
    if (!(await ctx.allows(COMMANDS[kind].archive, url, req))) return text('Forbidden', { status: 403 })
    const form = await readForm(req)
    const restore = form.action === 'restore'
    const result = (await ctx.call(
      COMMANDS[kind].archive,
      {
        id,
        active: restore,
        propertyId: form.propertyId,
        expectedVersion: Number(form.expectedVersion),
        expectedPropertyVersion: Number(form.expectedPropertyVersion),
        requestKey: form.requestKey,
      },
      url,
      req,
    )) as OperationResult
    if (!result.ok) return answer(ctx, url, req, kind, id, { errors: operationErrors(ctx, url, req, result) })
    const query = new URLSearchParams({
      status: restore ? 'restored' : 'archived',
      lang: ctx.localeOf(url, req),
    })
    return seeOther(hospitalityScopedHref(url, `${locationPath(kind, id)}?${query.toString()}`))
  }

export const hospitalityRequestBuildingsId = recordRoute('building')
export const hospitalityRequestBuildingsIdArchive = lifecycleRoute('building')
export const hospitalityRequestLevelsId = recordRoute('floor')
export const hospitalityRequestLevelsIdArchive = lifecycleRoute('floor')
