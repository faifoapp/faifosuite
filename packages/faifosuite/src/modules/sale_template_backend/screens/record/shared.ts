import type { RecordContext } from '../../../../ui/client/record-runtime.tsx'

export type Row = Record<string, unknown>
export type Data = {
  record: Row & { lines: Row[]; teamIds: string[] }
  draftId: string
  save: boolean
  lifecycle?: boolean
  lang: 'vi' | 'en'
  teams: Row[]
  units: Row[]
  products: Row[]
}
export type Context = RecordContext<Data>
export const t = (c: Context, k: string) => c.t('sale_template.' + k)
export const kind = (c: Context) =>
  c.creating ? c.state('kind', c.draft('kind', 'quotation')) : String(c.data.record.kind)
export const formId = 'sale-template-form'
