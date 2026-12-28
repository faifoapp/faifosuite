// A configuration record of Accounting (an account, a journal, a tax, a payment term) opened over
// its list. Each screen names its fields, its form schema and the function that saves it; the
// record runtime owns opening, submitting, refusals and the unsaved-input question.
import type { FormSchema, JSXChild } from '@faifoapp/ketjs-view'
import { Button, DescriptionList, RecordActions, Stack } from 'faifo-design'
import type { FieldProps, RelationSelectConfig } from 'faifo-design'
import { RecordActionForm, RecordCloseTrigger, RecordFieldForm } from '../../../ui/client/record-form.tsx'
import { createRecordModal, recordIsland } from '../../../ui/client/record-runtime.tsx'
import type { RecordContext, RecordDefinition } from '../../../ui/client/record-runtime.tsx'
import { inScope } from '../../../ui/scope.ts'
import { numberLocale, plainDecimal } from '../../../ui/number-format.ts'
import { USER_RECORD_LABELS } from '../../user/modal-labels.ts'

export type ConfigurationData = {
  id: string
  lang: 'vi' | 'en'
  record: Record<string, string | boolean>
  edit: boolean
  choices: Record<string, Array<{ value: string; label: string }>>
  /** A relation whose picker also reads or creates records, by field; others list their `choices`. */
  relations?: Record<string, RelationSelectConfig>
  details?: Array<{ id: string; label: string; value: string }>
  /** Rows set up on the record, such as a term's milestones; `values` fill the row's own form. */
  lines?: Array<{ id: string; cells: Record<string, string>; values: Record<string, string> }>
}

export type ConfigurationContext = RecordContext<ConfigurationData>
type Context = ConfigurationContext

export type ConfigurationField = {
  name: string
  /** `relation` searches its choices; every other kind is the design system's own field. */
  type?: 'text' | 'decimal' | 'number' | 'date' | 'textarea' | 'checkbox' | 'select' | 'relation'
  /** Message keys without the module's prefix; the label is `field.<name>` by default. */
  label?: string
  help?: string
  required?: boolean
  full?: boolean
  placeholder?: string
}

export type ConfigurationRecord = {
  kind: string
  path: string
  /** Overrides the width the number of fields gives. */
  size?: 'small' | 'default' | 'large'
  words: { create: string; edit: string }
  fields: readonly ConfigurationField[]
  form: FormSchema
  save: string
  /** The function's input besides `id`, from the submitted form. */
  input: (form: FormData, context: ConfigurationContext) => Record<string, unknown>
  /**
   * For a record saved against the version that was read: the field a refusal of an older version
   * names. Once refused, the form cannot be sent again; it offers the saved version instead, which
   * replaces everything typed. Sending the same form with the new version would put back every
   * field the other person changed.
   */
  versionField?: string
  /** What follows the form, such as a term's milestones. */
  below?: (c: ConfigurationContext) => JSXChild
  /** After a new record saves: its list, or the record itself when more is set up on it. */
  afterCreate?: 'close' | 'open'
  /** The page a saved record opens instead, for one whose work goes on there. */
  opens?: (id: string) => string
  dialogs?: RecordDefinition<ConfigurationData>['dialogs']
  commands?: RecordDefinition<ConfigurationData>['commands']
}

const lang = () => (typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi')
const t = (c: Context, key: string) => c.t(`account_backend.${key}`)

const RELATION_WORDS = [
  'choose',
  'search',
  'more',
  'noRecords',
  'loading',
  'loadError',
  'close',
  'select',
  'retry',
  'clear',
  'chosen',
]

const relation = (c: Context, base: FieldProps, value: string): FieldProps => {
  const config: RelationSelectConfig = {
    name: base.name!,
    triggerId: base.id,
    ariaLabel: String(base.label),
    required: base.required,
    options: c.data.choices[base.name!] ?? [],
    ...c.data.relations?.[base.name!],
    value: value || null,
    invalid: Boolean(base.error),
    describedBy: base.error ? `${base.id}-error` : undefined,
    labels: {
      ...Object.fromEntries(RELATION_WORDS.map((word) => [word, c.t(`backend.relation.${word}`)])),
      dialogTitle: String(base.label),
      ...c.data.relations?.[base.name!]?.labels,
    } as RelationSelectConfig['labels'],
    disabled: base.disabled,
  }
  return { ...base, control: recordIsland('backend.relation-select', { id: base.id!, config }) }
}

export const configurationField = (
  c: Context,
  formId: string,
  field: ConfigurationField,
  values: ConfigurationData['record'] = c.data.record,
): FieldProps => {
  const held = values[field.name]
  const base: FieldProps = {
    id: `${formId}-${field.name}`,
    name: field.name,
    label: t(c, field.label ?? `field.${field.name}`),
    required: field.required,
    help: field.help ? t(c, field.help) : undefined,
    error: c.fieldError(field.name),
    disabled: c.busy || !c.data.edit,
    ...(field.full || field.type === 'textarea' ? { span: 'full' as const } : {}),
  }
  if (field.type === 'checkbox')
    return { ...base, type: 'checkbox', value: c.draftChecked(field.name, '1', held === true) }
  const value = c.draft(field.name, typeof held === 'string' ? held : '')
  if (field.type === 'relation') return relation(c, base, value)
  if (field.type === 'select')
    return { ...base, type: 'select', value, options: c.data.choices[field.name] ?? [] }
  if (field.type === 'decimal')
    return {
      ...base,
      type: 'decimal',
      numberLocale: numberLocale(c.data.lang),
      value: plainDecimal(value),
      placeholder: field.placeholder,
    }
  return { ...base, type: field.type ?? 'text', value, placeholder: field.placeholder }
}

/**
 * The dialog's width and columns follow how much it holds (UI-2): up to three fields make a small
 * dialog, more make a default one, both in one column; only past eight fields do short fields share
 * a row. Rows under the form (`below`) need the default width.
 */
export const configurationLayout = (record: Pick<ConfigurationRecord, 'size' | 'fields' | 'below'>) => ({
  size: record.size ?? (record.fields.length <= 3 && !record.below ? 'small' : 'default'),
  columns: record.fields.length > 8 ? (2 as const) : (1 as const),
})

export const configurationDefinition = (record: ConfigurationRecord): RecordDefinition<ConfigurationData> => {
  const formId = `${record.kind.replace('.', '-')}-form`
  const { size, columns } = configurationLayout(record)
  return {
    kind: record.kind,
    size,
    labels: () => USER_RECORD_LABELS[lang()],
    context: {
      route: (id, creating) =>
        `${record.path}/${creating ? 'new' : encodeURIComponent(id)}/context?lang=${lang()}`,
      query: ['company', 'branch'],
    },
    title: (c) => t(c, c.creating ? record.words.create : record.words.edit),
    body: (c) => (
      <Stack
        items={[
          c.data.details?.length ? <DescriptionList items={c.data.details} /> : null,
          <RecordFieldForm
            kind={c.kind}
            id={formId}
            command="save"
            noValidate
            columns={columns}
            fields={record.fields.map((field) => configurationField(c, formId, field))}
          />,
          record.below?.(c) ?? null,
        ]}
      />
    ),
    actions: (c) => (
      <RecordActions
        actions={[
          <RecordCloseTrigger>
            <Button
              label={c.data.edit ? t(c, 'action.cancelEdit') : c.t('recordModal.close')}
              variant="secondary"
            />
          </RecordCloseTrigger>,
          ...(c.data.edit
            ? [
                record.versionField && c.fieldError(record.versionField) ? (
                  <RecordActionForm kind={c.kind} command="loadNewVersion">
                    <Button
                      type="submit"
                      label={t(c, 'action.loadNewVersion')}
                      variant="primary"
                      loading={c.busy}
                    />
                  </RecordActionForm>
                ) : (
                  <Button
                    type="submit"
                    form={formId}
                    label={t(c, c.creating ? 'action.create' : 'action.save')}
                    variant="primary"
                    loading={c.busy}
                  />
                ),
              ]
            : []),
        ]}
      />
    ),
    commands: {
      save: {
        fn: record.save,
        form: record.form,
        input: (form, c) => ({ id: c.data.id, ...record.input(form, c) }),
        after: record.afterCreate ?? 'close',
        ...(record.opens
          ? { navigate: (_, c) => inScope(new URL(location.href), record.opens!(c.data.id)) }
          : {}),
      },
      ...(record.versionField
        ? { loadNewVersion: { input: () => ({}), after: 'reload' as const, showsOutcome: true } }
        : {}),
      ...record.commands,
    },
    ...(record.dialogs ? { dialogs: record.dialogs } : {}),
  }
}

export const configurationModal = (record: ConfigurationRecord) =>
  createRecordModal(configurationDefinition(record))

const str = (form: FormData, name: string) => String(form.get(name) ?? '').trim()
export const formText = str
/** An optional value; emptied, it is sent as null so the record drops what it held. */
export const formOptional = (form: FormData, ...names: string[]) =>
  Object.fromEntries(names.map((name) => [name, str(form, name) || null]))
export const formChecked = (form: FormData, name: string) => form.has(name)
/** The version of the record this form was opened with; a new record has none to say. */
export const heldVersion = (c: ConfigurationContext) =>
  c.creating ? {} : { expectedRevision: Number(c.data.record.revision ?? 0) }
