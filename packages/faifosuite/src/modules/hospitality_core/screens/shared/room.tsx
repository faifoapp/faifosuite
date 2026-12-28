import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { Notice } from '../../../../ui/page-kit.ts'
import type { PropertyRow } from './property.tsx'
import type { RoomTypeRow } from './room-type.tsx'
import type { BuildingRow, FloorRow } from './location.tsx'
import type { FormField } from '../../../../ui/page-kit.ts'
import { choices } from './common.tsx'
import type { SetupForm } from '../setup-form.tsx'
import { hospitalityScopedHref } from '../scoped-href.ts'
import { setupFields, setupForm } from '../setup-form.tsx'

export type RoomRow = {
  version?: number
  id: string
  propertyId: string
  code: string
  name: string
  roomTypeId: string
  buildingId?: string | null
  floorId?: string | null
  capacity: number
  status: string
  note?: string | null
  active: boolean
  roomType?: { code?: string; name?: string } | null
  property?: { code?: string; name?: string } | null
  building?: { code?: string; name?: string } | null
  floor?: { code?: string; name?: string } | null
  currentStay?: {
    id?: string
    code?: string
    checkIn?: string
    checkOut?: string
    partner?: { name?: string } | null
  } | null
}

export type RoomDetail = RoomRow & {
  property?: { id?: string; code?: string; name?: string } | null
  roomType?: { id?: string; code?: string; name?: string } | null
  building?: { id?: string; code?: string; name?: string } | null
  floor?: { id?: string; code?: string; name?: string } | null
}

export type RoomFormValues = { expectedVersion?: number; requestKey?: string } & Pick<
  RoomDetail,
  'id' | 'propertyId' | 'roomTypeId' | 'buildingId' | 'floorId' | 'code' | 'name' | 'capacity'
>

export const roomFeedback = (
  _: Translator,
  status?: string | null,
  errors: readonly string[] = [],
): TemplateResult | null => {
  if (
    status === 'building-created' ||
    status === 'floor-created' ||
    status === 'created' ||
    status === 'saved' ||
    status === 'archived' ||
    status === 'restored'
  )
    return (
      <Notice
        title={_(`hospitality_core.room.feedback.${status}`)}
        message={_(
          status === 'archived' || status === 'restored'
            ? `hospitality_core.room.feedback.${status}Hint`
            : 'hospitality_core.room.feedback.savedHint',
        )}
        tone="positive"
      />
    )
  if (status === 'invalid' || errors.length)
    return (
      <Notice
        title={_('hospitality_core.feedback.invalid')}
        message={errors.join(' ') || _('hospitality_core.feedback.invalidHint')}
        tone="danger"
      />
    )
  return null
}

export const roomFormFields = (
  _: Translator,
  values: RoomFormValues,
  properties: readonly PropertyRow[],
  roomTypes: readonly RoomTypeRow[],
  buildings: readonly BuildingRow[],
  floors: readonly FloorRow[],
): FormField[] => [
  {
    name: 'propertyId',
    label: _('hospitality_core.room.field.property'),
    type: 'select',
    value: values.propertyId,
    options: choices(properties),
    required: true,
    disabled: true,
  },
  {
    name: 'roomTypeId',
    label: _('hospitality_core.room.field.roomType'),
    type: 'select',
    value: values.roomTypeId,
    options: choices(roomTypes),
    required: true,
  },
  {
    name: 'code',
    label: _('hospitality_core.room.field.code'),
    value: values.code,
    readOnly: 'version' in values || Number(values.expectedVersion ?? 0) > 0,
    required: true,
    help: _('hospitality_core.room.field.codeHint'),
  },
  {
    name: 'name',
    label: _('hospitality_core.room.field.name'),
    value: values.name,
    required: true,
  },
  {
    name: 'buildingId',
    label: _('hospitality_core.room.field.building'),
    type: 'select',
    value: values.buildingId,
    options: [{ value: '', label: _('hospitality_core.room.value.noBuilding') }, ...choices(buildings)],
  },
  {
    name: 'floorId',
    label: _('hospitality_core.room.field.floor'),
    type: 'select',
    value: values.floorId,
    options: [
      { value: '', label: _('hospitality_core.room.value.noFloor') },
      ...floors.map((floor) => ({
        value: floor.id,
        label: `${floor.building?.name ?? floor.building?.code ?? ''}${floor.building ? ' · ' : ''}${floor.name}`,
      })),
    ],
    // The building follows from the floor, so only the floor has to be picked.
    required: true,
    help: _('hospitality_core.room.field.floorHint'),
  },
  {
    name: 'capacity',
    label: _('hospitality_core.room.field.capacity'),
    type: 'number',
    value: values.capacity,
    required: true,
    step: '1',
  },
]

export const roomFormData = (
  _: Translator,
  values: RoomFormValues,
  properties: readonly PropertyRow[],
  roomTypes: readonly RoomTypeRow[],
  buildings: readonly BuildingRow[],
  floors: readonly FloorRow[],
  locale: string,
  action: string,
  submit: string,
  cancelHref: string,
  editable = true,
  sourceHref?: string,
): SetupForm => {
  const source = new URL(sourceHref ?? action, 'http://hospitality.local')
  return {
    action: hospitalityScopedHref(source, action),
    fields: setupFields(
      roomFormFields(_, values, properties, roomTypes, buildings, floors).map((field) =>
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
      propertyId: values.propertyId,
    },
    submit,
    editable,
    draft: !!values.requestKey,
    discard: _('hospitality_core.form.discardDraft'),
    cancel: { href: hospitalityScopedHref(source, cancelHref), label: _('hospitality_core.action.cancel') },
  }
}

export const roomForm = (...input: Parameters<typeof roomFormData>): TemplateResult =>
  setupForm(roomFormData(...input))
