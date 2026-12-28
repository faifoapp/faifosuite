// A setup form as data. The server prepares it, with the words, the values and the pickers it draws itself; the
// server and the client then draw it the same way.
import { Field, FormGrid, RecordForm as DesignRecordForm, Section, Stack } from 'faifo-design'
import type { FieldProps } from 'faifo-design'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { fieldData, fieldFromData, type FieldData } from '../../../ui/markup-data.ts'
import { RecordForm, type FormField } from '../../../ui/page-kit.ts'

export type SetupForm = {
  action: string
  hidden: Record<string, string>
  submit: string
  /** Without it the values are shown and cannot be sent. */
  editable: boolean
  /** The values were typed in a refused submit, so leaving still asks first. */
  draft: boolean
  /** The question asked before typed values are left behind. */
  discard: string
  cancel?: { href: string; label: string }
} & (
  | { fields: FieldData[]; groups?: undefined }
  /** A long form in named parts. */
  | { groups: Array<{ id: string; title: string; fields: FieldData[] }>; fields?: undefined }
)

/** Fields of either kit as data; a drawn control travels as its markup. */
export const setupFields = (fields: ReadonlyArray<FormField | FieldProps>): FieldData[] =>
  fields.map((field) => fieldData(field as FormField))

const drawn = (fields: FieldData[]) => fields.map(fieldFromData) as unknown as FieldProps[]

export const setupForm = (form: SetupForm): TemplateResult => {
  const { action, hidden, submit, editable, draft, discard, cancel } = form
  const leave: { cancelHref: string; cancelLabel: string } | { cancelHref?: null; cancelLabel?: null } =
    cancel ? { cancelHref: cancel.href, cancelLabel: cancel.label } : {}
  if (form.fields)
    return RecordForm({
      action,
      fields: form.fields.map(fieldFromData),
      hidden,
      submit,
      submitVariant: 'primary',
      submitPlacement: editable ? 'inside' : 'external',
      unsavedPrompt: editable ? discard : undefined,
      initialDraft: editable && draft,
      ...leave,
    })
  const groups = form.groups.map((group) => ({ ...group, fields: drawn(group.fields) }))
  return editable ? (
    <DesignRecordForm
      action={action}
      fields={[]}
      groups={groups}
      hidden={hidden}
      submitLabel={submit}
      submitVariant="primary"
      unsavedPrompt={discard}
      initialDraft={draft}
      cancelHref={cancel?.href}
      cancelLabel={cancel?.label}
    />
  ) : (
    <Stack
      divided
      items={groups.map((group) => (
        <Section
          id={group.id}
          title={group.title}
          body={<FormGrid items={group.fields.map((field) => <Field {...field} />)} />}
        />
      ))}
    />
  )
}
