import type { RoomRow } from './room.tsx'
import type { Translator } from '@faifoapp/ketjs'
import type { Column, FormField } from '../../../../ui/page-kit.ts'
import { Notice, badge, code, formatMoney } from '../../../../ui/page-kit.ts'
import type { PropertyRow } from './property.tsx'
import type { PolicyRow } from './catalogue.tsx'
import { choices } from './common.tsx'
import { plainDecimal } from '../../../../ui/number-format.ts'
import { ROOM_VIEW_TYPES } from '../../types.ts'
import type { SetupForm } from '../setup-form.tsx'
import { hospitalityScopedHref } from '../scoped-href.ts'
import { setupFields, setupForm } from '../setup-form.tsx'
import type { TemplateResult } from '@faifoapp/ketjs-view'

export type RoomTypeRow = {
  version?: number
  id: string
  propertyId?: string
  code: string
  name: string
  publicName?: string | null
  description?: string | null
  defaultCapacity: number
  maxAdults?: number
  maxChildren?: number
  maxInfants?: number
  maxExtraBeds?: number
  sizeSqm?: string | number | null
  viewType?: string | null
  sharedBathroom?: boolean
  baseRate: string | number
  published: boolean
  active: boolean
  rooms?: unknown[]
}

export type RoomTypeDetail = Omit<
  RoomTypeRow,
  'propertyId' | 'maxAdults' | 'maxChildren' | 'maxInfants' | 'maxExtraBeds' | 'viewType' | 'sharedBathroom'
> & {
  propertyId: string
  maxAdults: number
  maxChildren: number
  maxInfants: number
  maxExtraBeds: number
  viewType?: string | null
  sharedBathroom: boolean
  allowHourly?: boolean | null
  allowWeekly?: boolean | null
  allowMonthly?: boolean | null
  minHourlyHours?: number | null
  color?: string | null
  cancellationPolicyId?: string | null
  property?: { id?: string; code?: string; name?: string } | null
  rooms?: RoomRow[]
  beds?: Array<{ id?: string; type?: string; quantity?: number }>
  ratePlans?: Array<{ id?: string; code?: string; name?: string; active?: boolean }>
  cancellationPolicy?: { id?: string; code?: string; name?: string } | null
}

export type RoomTypeFormValues = { expectedVersion?: number; requestKey?: string } & Pick<
  RoomTypeDetail,
  | 'id'
  | 'propertyId'
  | 'code'
  | 'name'
  | 'publicName'
  | 'description'
  | 'defaultCapacity'
  | 'maxAdults'
  | 'maxChildren'
  | 'maxInfants'
  | 'maxExtraBeds'
  | 'sizeSqm'
  | 'viewType'
  | 'sharedBathroom'
  | 'allowHourly'
  | 'allowWeekly'
  | 'allowMonthly'
  | 'minHourlyHours'
  | 'baseRate'
  | 'color'
  | 'cancellationPolicyId'
  | 'published'
>

export type ContentImageRow = {
  id: string
  attachmentId: string
  propertyId?: string | null
  roomTypeId?: string | null
  category: string
  caption?: string | null
  sequence: number
  primary: boolean
  attachment?: { id?: string; name?: string } | null
}

export const roomTypeColumns = (_: Translator): Array<Column<RoomTypeRow>> => [
  { key: 'code', label: _('hospitality_core.col.code'), cell: (row) => code(row.code), kind: 'identifier' },
  { key: 'name', label: _('hospitality_core.col.name'), cell: (row) => row.name, priority: 'primary' },
  {
    key: 'capacity',
    label: _('hospitality_core.col.capacity'),
    cell: (row) => String(row.defaultCapacity),
    align: 'end',
    kind: 'number',
  },
  {
    key: 'rooms',
    label: _('hospitality_core.col.rooms'),
    cell: (row) => String(row.rooms?.length ?? 0),
    align: 'end',
    kind: 'number',
  },
  {
    key: 'baseRate',
    label: _('hospitality_core.col.baseRate'),
    cell: (row) => formatMoney(_, row.baseRate),
    align: 'end',
    kind: 'currency',
  },
  {
    key: 'published',
    label: _('hospitality_core.col.published'),
    cell: (row) =>
      badge(
        _(row.published ? 'hospitality_core.value.yes' : 'hospitality_core.value.no'),
        row.published ? 'positive' : 'neutral',
      ),
    kind: 'status',
  },
]

export const roomTypeFormFields = (
  _: Translator,
  values: RoomTypeFormValues,
  properties: readonly PropertyRow[],
  policies: readonly PolicyRow[],
  creating: boolean,
): FormField[] => [
  {
    name: 'propertyId',
    label: _('hospitality_core.roomType.field.property'),
    type: 'select',
    value: values.propertyId,
    options: choices(properties),
    required: true,
    disabled: !creating,
  },
  {
    name: 'code',
    label: _('hospitality_core.roomType.field.code'),
    value: values.code,
    readOnly: !creating,
    required: true,
    help: _('hospitality_core.roomType.field.codeHint'),
  },
  {
    name: 'name',
    label: _('hospitality_core.roomType.field.name'),
    value: values.name,
    required: true,
  },
  {
    name: 'publicName',
    label: _('hospitality_core.roomType.field.publicName'),
    value: values.publicName,
  },
  {
    name: 'defaultCapacity',
    label: _('hospitality_core.roomType.field.defaultCapacity'),
    type: 'number',
    value: values.defaultCapacity,
    required: true,
    step: '1',
  },
  {
    name: 'maxAdults',
    label: _('hospitality_core.roomType.field.maxAdults'),
    type: 'number',
    value: values.maxAdults,
    required: true,
    step: '1',
  },
  {
    name: 'maxChildren',
    label: _('hospitality_core.roomType.field.maxChildren'),
    type: 'number',
    value: values.maxChildren,
    required: true,
    step: '1',
  },
  {
    name: 'maxInfants',
    label: _('hospitality_core.roomType.field.maxInfants'),
    type: 'number',
    value: values.maxInfants,
    required: true,
    step: '1',
  },
  {
    name: 'maxExtraBeds',
    label: _('hospitality_core.roomType.field.maxExtraBeds'),
    type: 'number',
    value: values.maxExtraBeds,
    required: true,
    step: '1',
  },
  {
    name: 'sizeSqm',
    label: _('hospitality_core.roomType.field.sizeSqm'),
    type: 'decimal',
    numberLocale: 'inherit',
    value: plainDecimal(values.sizeSqm),
  },
  {
    name: 'viewType',
    label: _('hospitality_core.roomType.field.viewType'),
    type: 'select',
    value: values.viewType,
    options: [
      { value: '', label: _('hospitality_core.roomType.value.noViewType') },
      ...ROOM_VIEW_TYPES.map((value) => ({
        value,
        label: _(`hospitality_core.roomType.view.${value}`),
      })),
    ],
  },
  {
    name: 'sharedBathroom',
    label: _('hospitality_core.roomType.field.sharedBathroom'),
    type: 'checkbox',
    value: values.sharedBathroom,
  },
  {
    name: 'allowHourly',
    label: _('hospitality_core.roomType.field.allowHourly'),
    type: 'checkbox',
    value: values.allowHourly !== false,
    help: _('hospitality_core.roomType.field.allowHourlyHint'),
  },
  {
    name: 'minHourlyHours',
    label: _('hospitality_core.roomType.field.minHourlyHours'),
    type: 'number',
    value: values.minHourlyHours ?? 2,
    step: '1',
  },
  {
    name: 'allowWeekly',
    label: _('hospitality_core.roomType.field.allowWeekly'),
    type: 'checkbox',
    value: values.allowWeekly === true,
  },
  {
    name: 'allowMonthly',
    label: _('hospitality_core.roomType.field.allowMonthly'),
    type: 'checkbox',
    value: values.allowMonthly === true,
  },
  {
    name: 'baseRate',
    label: _('hospitality_core.roomType.field.baseRate'),
    type: 'decimal',
    numberLocale: 'inherit',
    value: plainDecimal(values.baseRate),
    required: true,
    help: _('hospitality_core.roomType.field.baseRateHint'),
  },
  {
    name: 'color',
    label: _('hospitality_core.roomType.field.color'),
    type: 'color',
    value: values.color || '#2563eb',
  },
  {
    name: 'cancellationPolicyId',
    label: _('hospitality_core.roomType.field.cancellationPolicy'),
    type: 'select',
    value: values.cancellationPolicyId,
    options: [{ value: '', label: _('hospitality_core.roomType.value.inheritPolicy') }, ...choices(policies)],
  },
  {
    name: 'published',
    label: _('hospitality_core.roomType.field.published'),
    type: 'checkbox',
    value: values.published,
    help: _('hospitality_core.roomType.field.publishedHint'),
  },
  {
    name: 'description',
    label: _('hospitality_core.roomType.field.description'),
    type: 'textarea',
    value: values.description,
    span: 'full',
  },
]

export const roomTypeFormData = (
  _: Translator,
  values: RoomTypeFormValues,
  properties: readonly PropertyRow[],
  policies: readonly PolicyRow[],
  locale: string,
  action: string,
  submit: string,
  cancelHref: string,
  creating: boolean,
  editable = true,
  sourceHref?: string,
): SetupForm => {
  const source = new URL(sourceHref ?? action, 'http://hospitality.local')
  return {
    action: hospitalityScopedHref(source, action),
    fields: setupFields(
      roomTypeFormFields(_, values, properties, policies, creating).map((field) =>
        editable ? field : { ...field, disabled: true, readOnly: true },
      ),
    ),
    hidden: {
      id: values.id,
      expectedVersion: String(
        values.expectedVersion ?? ('version' in values ? Number(values.version ?? 0) : 0),
      ),
      requestKey: values.requestKey ?? crypto.randomUUID(),
      lang: locale,
      ...(!creating ? { propertyId: values.propertyId } : {}),
    },
    submit,
    editable,
    draft: !!values.requestKey,
    discard: _('hospitality_core.form.discardDraft'),
    cancel: { href: hospitalityScopedHref(source, cancelHref), label: _('hospitality_core.action.cancel') },
  }
}

export const roomTypeForm = (...input: Parameters<typeof roomTypeFormData>): TemplateResult =>
  setupForm(roomTypeFormData(...input))

export const roomTypeFeedback = (
  _: Translator,
  status?: string | null,
  errors: readonly string[] = [],
): TemplateResult | null => {
  if (status === 'created' || status === 'saved')
    return (
      <Notice
        title={_(`hospitality_core.roomType.feedback.${status}`)}
        message={_('hospitality_core.roomType.feedback.savedHint')}
        tone="positive"
      />
    )
  if (errors.length)
    return <Notice title={_('hospitality_core.feedback.invalid')} message={errors.join(' ')} tone="danger" />
  return null
}
