import type { FieldProps, RelationSelectConfig, RelationSelectLabels } from 'faifo-design'
import { recordIsland } from '../../../../../ui/client/record-runtime.tsx'
import { recordStateSelectControl } from '../../../../../ui/client/record-form.tsx'
import type { Context } from '../shared.ts'
import { t, chosen } from '../shared.ts'

export function field(c: Context, name: string, extra: Partial<FieldProps> = {}): FieldProps {
  return {
    id: 'promotion-' + name,
    name,
    locale: c.data.lang,
    label: t(c, name),
    value: c.draft(name, String(c.data.record[name] ?? '')),
    disabled: c.busy || !c.data.save,
    error: c.fieldError(name),
    ...extra,
  }
}
export function select(
  c: Context,
  name: string,
  options: string[],
  fallback: string,
  extra: Partial<FieldProps> = {},
): FieldProps {
  const base = field(c, name, extra)
  return {
    ...base,
    control: recordStateSelectControl({
      id: base.id!,
      name,
      state: name,
      value: chosen(c, name, fallback),
      options: options.map((value) => ({ value, label: t(c, value) })),
      disabled: Boolean(base.disabled),
      invalid: Boolean(base.error),
      describedBy:
        [base.help ? base.id + '-help' : '', base.error ? base.id + '-error' : '']
          .filter(Boolean)
          .join(' ') || null,
    }),
  }
}
export function relation(c: Context, name: string, ref: string, multiple = true, gift = false): FieldProps {
  const saved = c.data.record[name],
    value = c.draft(name, Array.isArray(saved) ? saved.join(',') : String(saved ?? ''))
  const base = field(c, name)
  const labels = Object.fromEntries(
    [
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
    ].map((key) => [key, c.t('backend.relation.' + key)]),
  ) as Omit<RelationSelectLabels, 'dialogTitle'>
  const config: RelationSelectConfig = {
    name,
    ariaLabel: base.label,
    triggerId: base.id,
    multiple,
    ...(multiple ? { values: String(value).split(',').filter(Boolean) } : { value: String(value) || null }),
    disabled: Boolean(base.disabled),
    invalid: Boolean(base.error),
    options: c.data.references[name] ?? [],
    labels: { ...labels, dialogTitle: String(base.label) },
    manager: {
      listFunction: 'loyalty_sale.searchProgramReferences',
      listInput: { kind: ref, ...(gift ? { gift: true } : {}) },
      searchInDropdown: true,
      limit: 25,
    },
  }
  return { ...base, control: recordIsland('backend.relation-select', { id: base.id!, config }) }
}
