import type { RecordContext } from '../../../../ui/client/record-runtime.tsx'

export type Row = Record<string, unknown>
export type Data = {
  record: Row
  references: Record<string, Array<{ value: string; label: string }>>
  summary: { reward: string; usage: string } | null
  save: boolean
  lifecycle: boolean
  generate: boolean
  cardHref: string | null
  lang: 'vi' | 'en'
}
export type Context = RecordContext<Data>
export const t = (c: Context, key: string) => c.t('sale_promotion_backend.' + key)
export const chosen = (c: Context, key: string, fallback: string) =>
  c.state(key, c.draft(key, String(c.data.record[key] ?? fallback)))
export const kind = (c: Context) => chosen(c, 'programType', 'promotion')
