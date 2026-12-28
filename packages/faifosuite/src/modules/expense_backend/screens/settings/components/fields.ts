import type { FieldProps } from 'faifo-design'
import type { Context, Option } from '../shared.ts'
import { t } from '../shared.ts'

export function fields(c: Context): FieldProps[] {
  const select = (name: string, options: Option[], help?: string): FieldProps => ({
    id: `expense-settings-${name}`,
    name,
    label: t(c, name),
    type: 'select',
    value: c.draft(name, String(c.data.settings[name] ?? '')),
    options: [{ value: '', label: '—' }, ...options],
    error: c.fieldError(name),
    disabled: c.busy || !c.data.save,
    ...(help ? { help } : {}),
  })
  return [
    select('journalId', c.data.journals, t(c, 'journalHint')),
    select('payableAccountId', c.data.accounts),
    select('advanceAccountId', c.data.accounts),
  ]
}
