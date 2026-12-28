import { text, type Route, type ServeContext } from '@faifoapp/ketjs'
import { recordModalHref } from '../../../../ui/record-islands.tsx'
import { seeOther } from '../../../backend/forms.ts'
import { hospitalityClientPage } from '../hospitality-admin-page.tsx'
import { propertyFormControls } from '../property-form-controls.ts'
import type { BranchChoice, PropertyDetail, PropertyFormValues } from '../shared/property.tsx'
import type { PolicyRow } from '../shared/catalogue.tsx'
import type { PropertyWorkbench, Readiness } from './data.ts'
import { PROPERTY_WORDS, propertyPageView } from './page.tsx'
import { preparePropertyPage } from './prepare.ts'

/** Answer a property's page, for a visit or for a refused command. */
export const renderPropertyDetail = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  id: string,
  errors: readonly string[] = [],
  attempted?: PropertyFormValues,
  draft?: Record<string, string>,
) => {
  const [property, policies, branches] = (await Promise.all([
    ctx
      .call('hospitality_core.getPropertyProfile', { id }, url, req)
      .then((value) => (value as { property: PropertyDetail | null }).property),
    ctx
      .allows('hospitality_core.listCancellationPolicies', url, req)
      .then((allowed) =>
        allowed ? ctx.call('hospitality_core.listCancellationPolicies', {}, url, req) : [],
      ),
    ctx
      .allows('hospitality_core.lookupPropertyBranches', url, req)
      .then((allowed) => (allowed ? ctx.call('hospitality_core.lookupPropertyBranches', {}, url, req) : [])),
  ])) as [PropertyDetail | null, PolicyRow[], BranchChoice[]]
  if (!property) return text('Not found', { status: 404 })
  const [workbench, readiness, addressOptions] = (await Promise.all([
    ctx.call('hospitality_core.getPropertyWorkbench', { propertyId: id }, url, req),
    ctx.call('hospitality_core.propertyReadiness', { propertyId: id }, url, req),
    ctx.call(
      'hospitality_core.getPropertyAddressOptions',
      { countryCode: property.countryCode ?? 'VN', divisionId: property.divisionId },
      url,
      req,
    ),
  ])) as [PropertyWorkbench, Readiness, NonNullable<PropertyWorkbench['addressOptions']>]
  workbench.addressOptions = addressOptions
  const legacyDialog = url.searchParams.get('dialog')
  if (
    req.method === 'GET' &&
    !errors.length &&
    ['building', 'floor', 'fee', 'locale'].includes(legacyDialog ?? '')
  ) {
    const next = new URL(url)
    next.searchParams.delete('dialog')
    next.searchParams.delete('item')
    next.searchParams.set('property', id)
    let recordId = url.searchParams.get('item') ?? 'new'
    if (legacyDialog === 'locale')
      recordId = String(
        workbench.locales.find((row) => !row.roomTypeId && row.locale === url.searchParams.get('locale'))
          ?.id ?? 'new',
      )
    return seeOther(
      recordModalHref(next.pathname + next.search, { kind: `hospitality.${legacyDialog}`, id: recordId }),
    )
  }
  const names = [
    'saveProperty',
    'setPropertyLifecycle',
    'setInspectionRequirement',
    'saveBuilding',
    'archiveBuilding',
    'saveFloor',
    'archiveFloor',
    'savePropertyCharge',
    'saveContentLocale',
    'removeContentLocale',
    'listContentImages',
    'attachContentImage',
    'updateContentImage',
    'setPrimaryContentImage',
    'reorderContentImages',
    'removeContentImage',
  ]
  const rights = await Promise.all(names.map((name) => ctx.allows(`hospitality_core.${name}`, url, req)))
  const capabilities = Object.fromEntries(names.map((name, index) => [name, rights[index]!]))
  const selectedRoomType = workbench.roomTypes.find((row) => row.id === url.searchParams.get('photos'))
  workbench.photoTarget = selectedRoomType ? String(selectedRoomType.id) : null
  workbench.images = capabilities.listContentImages
    ? ((await ctx.call(
        'hospitality_core.listContentImages',
        selectedRoomType ? { roomTypeId: selectedRoomType.id } : { propertyId: id },
        url,
        req,
      )) as Array<Record<string, unknown>>)
    : []
  const lang = ctx.localeOf(url, req)
  workbench.addressOptions!.controls = await propertyFormControls(
    ctx,
    url,
    req,
    attempted ?? property,
    policies,
    workbench.branch && !branches.some((row) => row.id === workbench.branch!.id)
      ? [...branches, workbench.branch]
      : branches,
    capabilities.saveProperty === true,
    addressOptions,
  )
  return hospitalityClientPage(ctx, url, req, {
    title: property.name,
    translate: false,
    words: PROPERTY_WORDS,
    view: propertyPageView,
    prepare: (_) =>
      preparePropertyPage(
        _,
        { property, policies, branches, data: workbench, readiness, can: capabilities },
        url,
        lang,
        { errors, attempted, draft },
      ),
  })
}
