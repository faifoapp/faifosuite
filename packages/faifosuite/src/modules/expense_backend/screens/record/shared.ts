import type { FieldProps } from 'faifo-design'
import type { RecordContext } from '../../../../ui/client/record-runtime.tsx'
import { formatMoney } from '../../../../ui/money-format.ts'

type Row = Record<string, unknown>
export type Option = { value: string; label: string; fund?: boolean; account?: string; rate?: string }
export type Data = {
  record: Row
  draftId: string
  lang: 'vi' | 'en'
  commands: string[]
  lines: Array<{ account: string; debit: string; credit: string }>
  configured: boolean
  entry: { id: string; name: string; state: string; href: string | null } | null
  warnings: Array<{ code: string; params: Record<string, string> }>
  choices: Record<'branches' | 'categories' | 'bankAccounts' | 'employees' | 'taxes', Option[]>
  /** Whether the reader may search categories, and create a missing one from the picker. */
  categoryAccess?: { list: boolean; create: boolean }
  /** The accounts a new category may post to; empty unless the reader may create one. */
  accounts?: Option[]
}
export type Context = RecordContext<Data>

export const language = () =>
  typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi'
export const t = (c: Context, key: string, params?: Record<string, unknown>) => c.t(`expense.${key}`, params)
export const can = (c: Context, command: string) => c.data.commands.includes(command)
export const editable = (c: Context) => can(c, 'saveExpense')
// Expenses are kept in đồng; a claimed amount keeps the decimals it was entered with.
export const money = (c: Context, value: unknown) =>
  formatMoney({ locale: c.data.lang }, Number(value ?? 0), 'VND', { maximumFractionDigits: 2 })

/** A choice that changes what else the form asks: the runtime re-renders with it. */
export const choice = (c: Context, name: string) =>
  c.state(name, c.draft(name, String(c.data.record[name] ?? '')))

export const field = (c: Context, name: string, props: Partial<FieldProps> = {}): FieldProps => ({
  id: `expense-${name}`,
  name,
  label: t(c, name),
  value: c.draft(name, String(c.data.record[name] ?? '')),
  error: c.fieldError(name),
  disabled: c.busy,
  locale: c.data.lang,
  ...props,
})
