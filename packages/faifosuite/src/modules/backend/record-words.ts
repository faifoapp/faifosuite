import type { Route, ServeContext } from '@faifoapp/ketjs'
import { USER_RECORD_LABELS } from '../user/modal-labels.ts'

const SHARED = [
  'backend.relation.',
  'backend.validation.',
  'backend.table.',
  'backend.chrome.',
  'backend.collection.',
]

/** The words a record reads in the browser: its module's `own`, and the ones the record runtime shows. */
export const recordWords = async (
  ctx: ServeContext,
  req: Parameters<Route>[1],
  lang: 'vi' | 'en',
  own: readonly string[],
): Promise<Record<string, string>> => {
  const prefixes = [...own, ...SHARED]
  const live = await ctx.live(req)
  return {
    ...Object.fromEntries(
      Object.entries(live.messages?.[lang] ?? {}).filter(([key]) =>
        prefixes.some((prefix) => key.startsWith(prefix)),
      ),
    ),
    ...USER_RECORD_LABELS[lang],
  } as Record<string, string>
}
