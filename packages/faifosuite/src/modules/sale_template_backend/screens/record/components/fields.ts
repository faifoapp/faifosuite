import type { FieldProps } from 'faifo-design'
import { recordStateSelectControl } from '../../../../../ui/client/record-form.tsx'
import type { Context } from '../shared.ts'
import { t, kind } from '../shared.ts'

export function fields(c: Context): FieldProps[] {
  const field = (name: string, props: Partial<FieldProps> = {}): FieldProps => ({
    id: 'template-' + name,
    name,
    label: t(c, name),
    value: c.draft(name, String(c.data.record[name] ?? '')),
    error: c.fieldError(name),
    disabled: c.busy || !c.data.save,
    ...props,
  })
  return [
    field('name', { required: true, maxLength: 80 }),
    field('kind', {
      control: recordStateSelectControl({
        id: 'template-kind',
        name: 'kind',
        state: 'kind',
        value: kind(c),
        disabled: !c.creating || c.busy || !c.data.save,
        options: ['quotation', 'section'].map((value) => ({ value, label: t(c, value) })),
      }),
    }),
    field('ownerName', { readOnly: true, value: String(c.data.record.ownerName ?? '—') }),
    field('teamIds', {
      type: 'checkbox-group',
      options: c.data.teams.map((row) => ({
        value: String(row.id),
        label: String(row.name),
        checked: c.draftChecked('teamIds', String(row.id), c.data.record.teamIds.includes(String(row.id))),
      })),
      help: t(c, 'teamsHint'),
      span: 'full',
    }),
    ...(kind(c) === 'quotation'
      ? [
          field('validityDays', { type: 'number', min: 1, max: 365 }),
          field('notes', { type: 'textarea', span: 'full' }),
        ]
      : []),
  ]
}
