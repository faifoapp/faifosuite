import type { RecordContext } from '../../../../ui/client/record-runtime.tsx'

export type Row = Record<string, unknown>
export type Option = { value: string; label: string }
export type SettingsData = {
  settings: Row
  categories: Row[]
  accounts: Option[]
  journals: Option[]
  save: boolean
  lang: 'vi' | 'en'
}
export type Context = RecordContext<SettingsData>
export const t = (c: Context, key: string) => c.t(`expense.${key}`)
export const formId = 'expense-settings-form'
