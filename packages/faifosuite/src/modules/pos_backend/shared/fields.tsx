import { html, type JSXChild, renderIsland, renderToString, trustedMarkup } from '@faifoapp/ketjs-view'
import {
  createRelationSelectView,
  Field,
  FormGrid,
  type FieldOption,
  type FieldProps,
  type RelationSelectConfig,
} from 'faifo-design'
import { WithoutScript } from '../../../ui/crm-import.tsx'
import type { RecordContext } from '../../../ui/client/record-runtime.tsx'

/** One field of a POS form as the server describes it: JSON, in the reader's language. */
export type PosField = {
  name: string
  label: string
  kind: 'text' | 'amount' | 'quantity' | 'choice' | 'relation' | 'notes' | 'check'
  value?: string
  options?: FieldOption[]
  required?: boolean
  help?: string
}

export type PosLang = 'vi' | 'en'
type Context = RecordContext<{ lang: PosLang }>

const RELATION_LABELS = [
  'choose',
  'search',
  'more',
  'noRecords',
  'loading',
  'loadError',
  'close',
  'select',
  'create',
  'edit',
  'save',
  'cancel',
  'remove',
  'confirmRemove',
  'retry',
  'clear',
  'chosen',
] as const

const nativeOptions = (options: FieldOption[]): FieldOption[] => [{ value: '', label: '—' }, ...options]

/** The picker's list for a browser without scripts. It follows the picker, so what is chosen here is posted. */
const nativeSelect = (id: string, { name, ariaLabel, value, options = [] }: RelationSelectConfig) => (
  <WithoutScript>
    {Field({
      id: `${id}-native`,
      name,
      label: ariaLabel ?? '',
      labelHidden: true,
      type: 'select',
      value: value ?? '',
      options: nativeOptions(options),
    })}
  </WithoutScript>
)

/**
 * A relation picker in its island's host. The server fills the host, so the browser takes the picker over with
 * the record around it. The browser writes the host empty: the page starts the island there, and what the
 * server wrote is kept until the picker's configuration changes.
 */
const relationPicker = (id: string, config: RelationSelectConfig): JSXChild => {
  const server = typeof document === 'undefined'
  const host = renderIsland(
    'backend.relation-select',
    () => (server ? createRelationSelectView({ id, config }) : { view: () => html`` }),
    { id, config },
    { key: ['id'] },
  )
  return html`${trustedMarkup(server ? host + renderToString(nativeSelect(id, config)) : host)}`
}

/**
 * A described field with its draft and refusal. The page draws amounts in the reader's number marks and
 * relations as pickers; the answer to a refused native form keeps the plain decimal and a native select,
 * which submit the same names and values.
 */
export const posField = (c: Context, form: string, spec: PosField): FieldProps => {
  const live = c.presentation === 'page'
  const id = `${form}-${spec.name}`
  const error = c.fieldError(spec.name)
  // A list without a blank entry shows its first one, which is then what an untouched form holds. A
  // required picker fills in only a sole answer: among several, the person has to say which.
  const only = spec.kind === 'relation' && spec.required && spec.options?.length === 1
  const shown = spec.value ?? (spec.kind === 'choice' || only ? spec.options?.[0]?.value : undefined) ?? ''
  const value = c.draft(spec.name, shown)
  const base: FieldProps = {
    id,
    name: spec.name,
    label: spec.label,
    value,
    required: spec.required,
    help: spec.help,
    error,
    disabled: c.busy,
    layout: 'inline',
  }
  const options = spec.options ?? []
  switch (spec.kind) {
    case 'amount':
    case 'quantity':
      return {
        ...base,
        type: live ? 'decimal' : 'text',
        inputMode: 'decimal',
        align: 'end',
        width: spec.kind === 'quantity' ? 'xs' : 'sm',
        // The server draws this form too and a native submit reads it: the value stays the plain
        // decimal and the runtime writes the reader's marks (`ui/client/inherited-numbers.ts`).
        ...(live ? { numberLocale: 'inherit' } : {}),
      }
    case 'notes':
      return { ...base, type: 'textarea', span: 'full', rows: 3 }
    case 'check':
      return {
        ...base,
        type: 'checkbox',
        submitValue: '1',
        value: undefined,
        checked: c.draftChecked(spec.name, '1', spec.value === '1'),
      }
    case 'choice':
      return { ...base, type: 'select', options }
    case 'relation': {
      if (!live) return { ...base, type: 'select', options: nativeOptions(options) }
      const describedBy = [spec.help ? `${id}-help` : '', error ? `${id}-error` : '']
        .filter(Boolean)
        .join(' ')
      return {
        ...base,
        control: relationPicker(id, {
          name: spec.name,
          triggerId: id,
          ariaLabel: spec.label,
          value: value || null,
          options,
          required: spec.required === true,
          disabled: c.busy,
          invalid: Boolean(error),
          describedBy: describedBy || undefined,
          labels: {
            ...Object.fromEntries(RELATION_LABELS.map((key) => [key, c.t(`backend.relation.${key}`)])),
            dialogTitle: spec.label,
          } as RelationSelectConfig['labels'],
        }),
      }
    }
    default:
      return { ...base, type: 'text' }
  }
}

export const posFieldGrid = (c: Context, form: string, fields: readonly PosField[], columns: 2 | 3 = 3) => (
  <FormGrid columns={columns} items={fields.map((field) => Field(posField(c, form, field)))} />
)
