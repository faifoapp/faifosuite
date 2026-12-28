import { randomUUID } from 'node:crypto'
import type { Translator } from '@faifoapp/ketjs'
import { defineFormSchema } from '@faifoapp/ketjs-view'
import type { FormRefusal } from '../../../backend/forms.ts'
import { hospitalityScopedHref } from '../scoped-href.ts'
import { setupFields, type SetupForm } from '../setup-form.tsx'
import type { LocationKind } from './data.ts'

/** What can be typed on a building or a floor. Its code is fixed once it exists. */
export const locationForm = defineFormSchema({
  fields: { name: { type: 'text', required: true, trim: true }, sequence: { type: 'int' } },
})

export type LocationValues = {
  id: string
  propertyId: string
  buildingId?: string
  code: string
  name: string
  sequence: number | string
  expectedVersion: number
  expectedPropertyVersion: number
  /** The key of a refused submit, sent again with it. */
  requestKey?: string
}

export const locationFormData = (
  _: Translator,
  kind: LocationKind,
  values: LocationValues,
  url: URL,
  locale: string,
  editable: boolean,
  refusal?: FormRefusal,
): SetupForm => {
  const word = (name: string) => _(`hospitality_core.${kind}.${name}`)
  const query = `?lang=${encodeURIComponent(locale)}`
  return {
    action: hospitalityScopedHref(url, `${locationPath(kind, values.id)}${query}`),
    hidden: {
      id: values.id,
      propertyId: values.propertyId,
      ...(kind === 'floor' ? { buildingId: values.buildingId ?? '' } : {}),
      expectedVersion: String(values.expectedVersion),
      expectedPropertyVersion: String(values.expectedPropertyVersion),
      requestKey: values.requestKey ?? randomUUID(),
    },
    submit: word('action.save'),
    editable,
    draft: !!values.requestKey,
    discard: _('hospitality_core.form.discardDraft'),
    fields: setupFields([
      {
        name: 'code',
        label: word('field.code'),
        value: values.code,
        readOnly: true,
        required: true,
        disabled: !editable,
      },
      {
        name: 'name',
        label: word('field.name'),
        value: values.name,
        required: true,
        readOnly: !editable,
        disabled: !editable,
        error: refusal?.error('name'),
      },
      {
        name: 'sequence',
        label: word('field.sequence'),
        type: 'number',
        value: values.sequence,
        step: '1',
        readOnly: !editable,
        disabled: !editable,
        error: refusal?.error('sequence'),
      },
    ]),
  }
}

export const locationPath = (kind: LocationKind, id: string) =>
  kind === 'building'
    ? `/admin/hospitality/buildings/${encodeURIComponent(id)}`
    : `/admin/hospitality/levels/${encodeURIComponent(id)}`
