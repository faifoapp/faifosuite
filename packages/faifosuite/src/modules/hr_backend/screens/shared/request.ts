import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import { optionalRead } from '../../../backend/optional-read.ts'
import { recordWords as sharedRecordWords } from '../../../backend/record-words.ts'
import type { AnyRow } from '../../../backend/screen.ts'

export type Req = Parameters<Route>[1]
export type Choice = { value: string; label: string }

export const langOf = (ctx: ServeContext, url: URL, req: Req): 'vi' | 'en' =>
  ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'

/** A write another site's page submitted. */
export const crossSite = (req: Req): boolean => {
  const origin = req.headers.origin as string | undefined
  if (!origin) return false
  try {
    return new URL(origin).host !== String(req.headers.host ?? '')
  } catch {
    return true
  }
}

/**
 * The branches of the shown scope, by name. A viewer who may not list branches still chooses
 * among the ones the session holds, by id.
 */
export const branchChoices = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  _: Translator,
): Promise<Choice[]> => {
  const scope = await ctx.scopeOf(url, req)
  const held = [...new Set(scope.branches ?? (scope.branch ? [scope.branch] : []))]
  const rows = scope.company
    ? await optionalRead<AnyRow[]>(ctx, 'company.listBranches', { companyId: scope.company }, url, req, [])
    : []
  const names = new Map(
    rows.map((row) => [
      String(row.id),
      row.isRoot === true
        ? `${_('backend.context.rootBranch')} · ${String(row.code)}`
        : `${String(row.code)} · ${String(row.name)}`,
    ]),
  )
  return (held.length ? held : [...names.keys()]).map((id) => ({ value: id, label: names.get(id) ?? id }))
}

/** The words an HR record reads in the browser. */
export const recordWords = (
  ctx: ServeContext,
  req: Req,
  lang: 'vi' | 'en',
  own: readonly string[] = ['hr_backend.', 'hr.error.'],
): Promise<Record<string, string>> => sharedRecordWords(ctx, req, lang, own)
