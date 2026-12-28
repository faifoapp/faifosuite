import type { RoomRow } from './room.tsx'
import type { Translator } from '@faifoapp/ketjs'
import type { Column, FormField } from '../../../../ui/page-kit.ts'
import { badge, code } from '../../../../ui/page-kit.ts'
import type { PolicyRow } from './catalogue.tsx'
import { ACCOMMODATION_TYPES } from '../../types.ts'
import { choices } from './common.tsx'
import type { FieldProps, RelationSelectConfig } from 'faifo-design'
import { relationLabels } from '../../../backend/relation-select.ts'
import type { SetupForm } from '../setup-form.tsx'
import { createRelationSelectView } from 'faifo-design'
import { setupFields, setupForm } from '../setup-form.tsx'
import type { TemplateResult } from '@faifoapp/ketjs-view'

export type PropertyRow = {
  version?: number | null
  id: string
  companyId?: string
  branchId?: string | null
  code: string
  name: string
  accommodationType: string
  starRating: number
  city?: string | null
  country?: string | null
  addressLine?: string | null
  publicName?: string | null
  reservationEmail?: string | null
  reservationPhone?: string | null
  description?: string | null
  active: boolean
  rooms: number
  availableRooms: number
  attentionRooms: number
}

export type PropertyDetail = {
  version?: number | null
  lifecycle?: string | null
  inspectionRequired?: boolean | null
  businessDate?: string | null
  id: string
  companyId: string
  branchId?: string | null
  code: string
  name: string
  publicName?: string | null
  reservationEmail?: string | null
  reservationPhone?: string | null
  accommodationType: string
  timezone: string
  defaultCheckIn: string
  defaultCheckOut: string
  enforceTimes: boolean
  allowHourly?: boolean | null
  allowWeekly?: boolean | null
  allowMonthly?: boolean | null
  longStayBillOnCheckIn?: boolean | null
  starRating: number
  street1?: string | null
  street2?: string | null
  locality?: string | null
  postalCode?: string | null
  countryCode?: string | null
  countryId?: string | null
  divisionId?: string | null
  divisionText?: string | null
  addressLine?: string | null
  latitude?: string | number | null
  longitude?: string | number | null
  description?: string | null
  houseRules?: string | null
  childrenStayFree: boolean
  minimumGuestAge?: number | null
  defaultCancellationPolicyId?: string | null
  defaultCancellationPolicy?: { code?: string; name?: string } | null
  active: boolean
  buildings?: Array<{ id?: string }>
  floors?: Array<{ id?: string }>
  roomTypes?: Array<{ id?: string }>
  rooms?: RoomRow[]
  contacts?: Array<{ id?: string }>
}

export type PropertyFormValues = {
  raw?: Record<string, string>
  fieldErrors?: Record<string, string>
  provinceId?: string | null
  expectedVersion?: number
  requestKey?: string
  editing?: boolean
  timezoneLocked?: boolean
} & Pick<
  PropertyDetail,
  | 'id'
  | 'branchId'
  | 'code'
  | 'name'
  | 'publicName'
  | 'reservationEmail'
  | 'reservationPhone'
  | 'countryCode'
  | 'divisionId'
  | 'divisionText'
  | 'street1'
  | 'street2'
  | 'locality'
  | 'postalCode'
  | 'accommodationType'
  | 'timezone'
  | 'defaultCheckIn'
  | 'defaultCheckOut'
  | 'enforceTimes'
  | 'allowHourly'
  | 'allowWeekly'
  | 'allowMonthly'
  | 'longStayBillOnCheckIn'
  | 'starRating'
  | 'description'
  | 'houseRules'
  | 'childrenStayFree'
  | 'minimumGuestAge'
  | 'defaultCancellationPolicyId'
>

export type BranchChoice = {
  central?: boolean
  id: string
  code: string
  name: string
  active: boolean
}

export const propertyColumns = (_: Translator): Array<Column<PropertyRow>> => [
  { key: 'code', label: _('hospitality_core.col.code'), cell: (row) => code(row.code), kind: 'identifier' },
  { key: 'name', label: _('hospitality_core.col.name'), cell: (row) => row.name, priority: 'primary' },
  {
    key: 'type',
    label: _('hospitality_core.col.type'),
    cell: (row) => badge(_(`hospitality_core.accommodation.${row.accommodationType}`)),
    kind: 'status',
  },
  {
    key: 'location',
    label: _('hospitality_core.col.location'),
    cell: (row) => row.addressLine || [row.city, row.country].filter(Boolean).join(', ') || '—',
  },
  {
    key: 'rooms',
    label: _('hospitality_core.col.rooms'),
    cell: (row) => String(row.rooms),
    align: 'end',
    kind: 'number',
  },
  {
    key: 'stars',
    label: _('hospitality_core.col.stars'),
    cell: (row) => String(row.starRating),
    align: 'end',
    kind: 'number',
  },
]

export const PROPERTY_TIMEZONES = [
  'Asia/Ho_Chi_Minh',
  'Asia/Bangkok',
  'Asia/Singapore',
  'Asia/Kuala_Lumpur',
  'Asia/Jakarta',
  'Asia/Manila',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Sydney',
  'Europe/London',
  'America/New_York',
  'UTC',
] as const

export const propertyFormFields = (
  _: Translator,
  values: PropertyFormValues,
  policies: readonly PolicyRow[],
  branches: readonly BranchChoice[],
): FormField[] => {
  const timezones = [...new Set([values.timezone, ...PROPERTY_TIMEZONES])]
  const fields: FormField[] = [
    {
      name: 'code',
      label: _('hospitality_core.property.field.code'),
      value: values.code,
      required: true,
      readOnly: values.editing === true || 'version' in values,
    },
    { name: 'name', label: _('hospitality_core.property.field.name'), value: values.name, required: true },
    {
      name: 'publicName',
      label: _('hospitality_core.property.field.publicName'),
      value: values.publicName,
      help: _('hospitality_core.property.field.publicNameHint'),
    },
    {
      name: 'street1',
      label: _('hospitality_core.property.field.street1'),
      type: 'textarea',
      value: values.street1,
      required: true,
      span: 'full',
    },
    { name: 'street2', label: _('hospitality_core.property.field.street2'), value: values.street2 },
    { name: 'provinceId', label: _('hospitality_core.property.field.province'), value: values.provinceId },
    { name: 'divisionId', label: _('hospitality_core.property.field.division'), value: values.divisionId },
    {
      name: 'reservationEmail',
      label: _('hospitality_core.property.field.reservationEmail'),
      type: 'email',
      value: values.reservationEmail,
    },
    {
      name: 'reservationPhone',
      label: _('hospitality_core.property.field.reservationPhone'),
      type: 'tel',
      value: values.reservationPhone,
    },
    { name: 'locality', label: _('hospitality_core.property.field.locality'), value: values.locality },
    { name: 'postalCode', label: _('hospitality_core.property.field.postalCode'), value: values.postalCode },
    {
      name: 'branchId',
      label: _('hospitality_core.property.field.branch'),
      required: true,
      type: 'select',
      value: values.branchId,
      help: _('hospitality_core.property.field.branchHint'),
      options: [
        { value: '', label: _('hospitality_core.property.value.noBranch') },
        ...(values.branchId && !branches.some((branch) => branch.id === values.branchId)
          ? [{ value: values.branchId, label: _('hospitality_core.property.value.currentBranch') }]
          : []),
        ...branches.map((branch) => ({
          value: branch.id,
          label: `${branch.code} · ${branch.name}`,
        })),
      ],
    },
    {
      name: 'accommodationType',
      label: _('hospitality_core.property.field.accommodationType'),
      type: 'select',
      value: values.accommodationType,
      required: true,
      options: ACCOMMODATION_TYPES.map((value) => ({
        value,
        label: _(`hospitality_core.accommodation.${value}`),
      })),
    },
    {
      name: 'starRating',
      label: _('hospitality_core.property.field.starRating'),
      type: 'number',
      value: values.starRating,
      required: true,
      step: '1',
      help: _('hospitality_core.property.field.starRatingHint'),
    },
    {
      name: 'timezone',
      label: _('hospitality_core.property.field.timezone'),
      type: 'select',
      value: values.timezone,
      disabled: values.timezoneLocked === true,
      required: true,
      options: timezones.map((value) => ({ value, label: value })),
    },
    {
      name: 'defaultCheckIn',
      label: _('hospitality_core.property.field.defaultCheckIn'),
      type: 'time',
      value: values.defaultCheckIn,
      required: true,
      step: '60',
    },
    {
      name: 'defaultCheckOut',
      label: _('hospitality_core.property.field.defaultCheckOut'),
      type: 'time',
      value: values.defaultCheckOut,
      required: true,
      step: '60',
    },
    {
      name: 'enforceTimes',
      label: _('hospitality_core.property.field.enforceTimes'),
      type: 'checkbox',
      value: values.enforceTimes,
      help: _('hospitality_core.property.field.enforceTimesHint'),
    },
    {
      name: 'allowHourly',
      label: _('hospitality_core.property.field.allowHourly'),
      type: 'checkbox',
      value: values.allowHourly !== false,
      help: _('hospitality_core.property.field.allowHourlyHint'),
    },
    {
      name: 'allowWeekly',
      label: _('hospitality_core.property.field.allowWeekly'),
      type: 'checkbox',
      value: values.allowWeekly === true,
      help: _('hospitality_core.property.field.allowWeeklyHint'),
    },
    {
      name: 'allowMonthly',
      label: _('hospitality_core.property.field.allowMonthly'),
      type: 'checkbox',
      value: values.allowMonthly === true,
      help: _('hospitality_core.property.field.allowMonthlyHint'),
    },
    {
      name: 'longStayBillOnCheckIn',
      label: _('hospitality_core.property.field.longStayBillOnCheckIn'),
      type: 'checkbox',
      value: values.longStayBillOnCheckIn === true,
      help: _('hospitality_core.property.field.longStayBillOnCheckInHint'),
    },
    {
      name: 'childrenStayFree',
      label: _('hospitality_core.property.field.childrenStayFree'),
      type: 'checkbox',
      value: values.childrenStayFree,
    },
    {
      name: 'minimumGuestAge',
      label: _('hospitality_core.property.field.minimumGuestAge'),
      type: 'number',
      value: values.minimumGuestAge,
      step: '1',
    },
    {
      name: 'defaultCancellationPolicyId',
      label: _('hospitality_core.property.field.defaultCancellationPolicy'),
      type: 'select',
      value: values.defaultCancellationPolicyId,
      options: [
        { value: '', label: _('hospitality_core.property.value.noDefaultPolicy') },
        ...choices(policies),
      ],
    },
    {
      name: 'description',
      label: _('hospitality_core.property.field.description'),
      type: 'textarea',
      value: values.description,
      span: 'full',
    },
    {
      name: 'houseRules',
      label: _('hospitality_core.property.field.houseRules'),
      type: 'textarea',
      value: values.houseRules,
      span: 'full',
    },
  ]
  return fields.map((field) => ({
    ...field,
    ...(values.raw &&
    Object.hasOwn(values.raw, field.name) &&
    !field.readOnly &&
    !field.disabled &&
    field.type !== 'checkbox'
      ? { value: values.raw[field.name] }
      : {}),
    error: values.fieldErrors?.[field.name],
  }))
}

export type PropertyAddressOptions = {
  divisions: Array<{ id: string; officialName: string }>
  installed: boolean
  provinceId?: string | null
  controls?: Record<string, import('@faifoapp/ketjs-view').JSXChild>
}

export const propertyFormRelationConfigs = (
  _: Translator,
  values: PropertyFormValues,
  policies: readonly PolicyRow[],
  branches: readonly BranchChoice[],
  action: string,
  editable: boolean,
  addressOptions: PropertyAddressOptions,
) => {
  const result: Record<string, { id: string; config: RelationSelectConfig }> = {}
  for (const item of propertyFormFields(_, values, policies, branches)) {
    if (item.name === 'provinceId' && item.value == null) item.value = addressOptions.provinceId
    const field = { id: `property-${values.id}-${item.name}`, name: item.name, label: item.label }
    if (['provinceId', 'divisionId', 'branchId', 'defaultCancellationPolicyId'].includes(item.name)) {
      const address = ['provinceId', 'divisionId'].includes(item.name)
      const options = address
        ? addressOptions.divisions
            .filter((row) =>
              item.name === 'provinceId'
                ? row.id !== values.divisionId || row.id === addressOptions.provinceId
                : row.id === values.divisionId,
            )
            .map((row) => ({ value: row.id, label: row.officialName }))
        : [...(item.options ?? [])].filter((row) => row.value)
      if (item.value && !options.some((row) => row.value === item.value))
        options.push({
          value: String(item.value),
          label: item.name === 'divisionId' ? values.divisionText || String(item.value) : String(item.value),
        })
      const config: RelationSelectConfig = {
        name: field.name,
        required: item.required,
        ariaLabel: field.label,
        triggerId: field.id,
        value: String(item.value || ''),
        options,
        disabled: !editable || (address && !addressOptions.installed),
        labels: relationLabels(_, field.label),
        invalid: !!item.error,
        describedBy: item.error ? `${field.id}-error` : null,
        ...(item.name === 'divisionId'
          ? {
              manager: {
                listFunction: 'hospitality_core.lookupPropertyAddressDivisions',
                requestQuery: new URLSearchParams(
                  [...new URL(action, 'http://hospitality.local').searchParams].filter(([key]) =>
                    ['company', 'companies', 'branch', 'branches', 'lang'].includes(key),
                  ),
                ).toString(),
                listInput: { countryCode: values.countryCode ?? 'VN' },
                listInputFields: { parentId: 'provinceId' },
                searchInDropdown: true,
                resolveParam: 'id',
                labelField: 'officialName',
                limit: 20,
              },
            }
          : {}),
      }
      result[item.name] = { id: `${field.id}-picker`, config }
    }
  }
  return result
}

export const propertyFormData = (
  _: Translator,
  values: PropertyFormValues,
  policies: readonly PolicyRow[],
  branches: readonly BranchChoice[],
  locale: string,
  action: string,
  submit: string,
  cancelHref: string,
  editable = true,
  addressOptions: PropertyAddressOptions = { divisions: [], installed: false },
): SetupForm => {
  const addressFields = new Set([
    'street1',
    'street2',
    'provinceId',
    'divisionId',
    'locality',
    'postalCode',
    'reservationEmail',
    'reservationPhone',
  ])
  const generalFields = new Set(['code', 'name', 'publicName', 'branchId', 'accommodationType', 'starRating'])
  const relations = propertyFormRelationConfigs(
    _,
    values,
    policies,
    branches,
    action,
    editable,
    addressOptions,
  )
  const fields = propertyFormFields(_, values, policies, branches).map((item): FieldProps => {
    const field: FieldProps = {
      ...item,
      id: `property-${values.id}-${item.name}`,
      layout: 'inline',
      fields: undefined,
      disabled: !editable || item.disabled,
    }
    const relation = relations[item.name]
    if (relation) {
      field.control = addressOptions.controls?.[item.name] ?? createRelationSelectView(relation).view()
      if (['provinceId', 'divisionId'].includes(item.name) && !addressOptions.installed)
        field.help = _('hospitality_core.property.field.catalogueMissing')
    }
    return field
  })
  const groups = [
    {
      id: 'property-general',
      title: _('hospitality_core.property.group.general'),
      fields: fields.filter((field) => generalFields.has(field.name)),
    },
    {
      id: 'property-address',
      title: _('hospitality_core.property.group.address'),
      fields: fields.filter((field) => addressFields.has(field.name)),
    },
    {
      id: 'property-settings',
      title: _('hospitality_core.property.group.settings'),
      fields: fields.filter((field) => !addressFields.has(field.name) && !generalFields.has(field.name)),
    },
  ]
  return {
    action,
    groups: groups.map((group) => ({ ...group, fields: setupFields(group.fields) })),
    hidden: {
      id: values.id,
      lang: locale,
      countryCode: values.countryCode ?? 'VN',
      divisionText: values.divisionText ?? '',
      ...(!addressOptions.installed ? { divisionId: values.divisionId ?? '' } : {}),
      expectedVersion: String(
        values.expectedVersion ?? ('version' in values ? Number(values.version ?? 0) : 0),
      ),
      requestKey: values.requestKey ?? crypto.randomUUID(),
    },
    submit,
    editable,
    draft: !!values.requestKey,
    discard: _('hospitality_core.form.discardDraft'),
    cancel: { href: cancelHref, label: _('hospitality_core.action.cancel') },
  }
}

export const propertyForm = (...input: Parameters<typeof propertyFormData>): TemplateResult =>
  setupForm(propertyFormData(...input))
