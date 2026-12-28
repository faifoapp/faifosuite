import { randomUUID } from 'node:crypto'
import type { Translator } from '@faifoapp/ketjs'
import { preparePropertyContent } from '../property-content/prepare.ts'
import { propertyFormData } from '../shared/property.tsx'
import type { BranchChoice, PropertyDetail, PropertyFormValues } from '../shared/property.tsx'
import type { PolicyRow } from '../shared/catalogue.tsx'
import {
  PROPERTY_SECTIONS,
  type Item,
  type PropertyLifecycle,
  type PropertyPage,
  type PropertySection,
  type PropertySectionData,
  type PropertyWorkbench,
  type Readiness,
} from './data.ts'
import { propertyHref } from './paths.ts'

export type PropertyRead = {
  property: PropertyDetail
  policies: PolicyRow[]
  branches: BranchChoice[]
  data: PropertyWorkbench
  readiness: Readiness
  can: Record<string, boolean>
}

/** What a refused command leaves on screen: why, and what was typed. */
export type PropertyRefusal = {
  errors?: readonly string[]
  attempted?: PropertyFormValues
  draft?: Record<string, string>
}

/** The section an address asks for; an unknown one is the first. */
export const propertySection = (url: URL): PropertySection =>
  PROPERTY_SECTIONS.find((section) => section === url.searchParams.get('section')) ?? 'information'

/** Build the page from what the server has read for this viewer. */
export function preparePropertyPage(
  _: Translator,
  { property, policies, branches, data, readiness, can }: PropertyRead,
  url: URL,
  locale: string,
  { errors = [], attempted, draft }: PropertyRefusal = {},
): PropertyPage {
  const t = (key: string) => _(`hospitality_core.propertyWorkbench.${key}`)
  // The branch it already has stays a choice, even when the reader could not pick it anew.
  const branchChoices =
    data.branch && !branches.some((branch) => branch.id === data.branch!.id)
      ? [...branches, data.branch]
      : branches
  const keyed = (rows: Item[]) => rows.map((row) => ({ ...row, requestKey: randomUUID() }))

  const section = (): PropertySectionData => {
    const kind = propertySection(url)
    if (kind === 'structure') return { kind, buildings: keyed(data.buildings), floors: keyed(data.floors) }
    if (kind === 'fees') return { kind, charges: data.charges, currency: data.currency }
    if (kind === 'content')
      return { kind, content: preparePropertyContent({ property, data, url, can, errors, draft }) }
    const here = propertyHref(url)
    return {
      kind,
      readOnly: !can.saveProperty,
      form: propertyFormData(
        _,
        {
          ...(attempted ?? property),
          code: property.code,
          editing: true,
          timezoneLocked: data.timezoneLocked,
          timezone: data.timezoneLocked ? property.timezone : (attempted?.timezone ?? property.timezone),
        },
        policies,
        branchChoices,
        locale,
        here,
        t('save'),
        here,
        can.saveProperty === true,
        data.addressOptions,
      ),
      ...(can.setInspectionRequirement ? { inspectionKey: randomUUID() } : {}),
      ...(can.setPropertyLifecycle ? { lifecycleKey: randomUUID() } : {}),
    }
  }

  const when = new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: property.timezone,
  })
  const change = (row: Item) => {
    const event = `event.${String(row.action)}`
    return [
      when.format(new Date(String(row.occurredAt))),
      String(row.actorName ?? row.actorId ?? t('system')),
      _.resolves(`hospitality_core.propertyWorkbench.${event}`) ? t(event) : t('otherChange'),
    ].join(' · ')
  }

  return {
    address: url.pathname + url.search,
    locale,
    property: {
      id: property.id,
      code: property.code,
      name: property.name,
      accommodationType: property.accommodationType,
      timezone: property.timezone,
      active: property.active,
      version: property.version ?? 0,
      lifecycle: (property.lifecycle ?? (property.active ? 'active' : 'stopped')) as PropertyLifecycle,
      inspectionRequired: property.inspectionRequired === true,
    },
    branch: branchChoices.find((branch) => branch.id === property.branchId)?.name,
    section: section(),
    readiness,
    imageCount: data.imageCount,
    missingContent: data.missingContent,
    history: (data.history ?? []).map(change),
    can,
    errors: [...errors],
  }
}
