import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { inLocale } from '../../../backend/screen.ts'
import type { TableSelection } from '../../../../ui/index.ts'
import { inScope } from '../../../../ui/scope.ts'
import { BULK_FN, BULK_PATH, LIST_PATH } from '../../paths.ts'
import { onlyPost } from '../../post.ts'
import type { PartnerQuery } from './query.ts'

/** The commands for checked rows. Restore is offered where archived partners are listed. */
export const bulkSelection = (_: Translator, url: URL, query: PartnerQuery): TableSelection => ({
  formId: 'partner-directory-bulk',
  action: inScope(url, BULK_PATH),
  hidden: { returnTo: `${url.pathname}${url.search}` },
  presentation: 'bar',
  actions: [
    { id: 'archive', label: _('partner_backend.action.bulkArchive') },
    ...(query.archived || query.groupBy === 'state'
      ? [{ id: 'restore', label: _('partner_backend.action.bulkRestore') }]
      : []),
  ],
})

/** Archives or restores the checked partners, then returns to the list they were checked in. */
export const partnersBulkRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    const denied = onlyPost(req)
    if (denied) return denied
    const form = await readForm(req)
    const ids = Object.keys(form)
      .filter((key) => key.startsWith('selected.'))
      .map((key) => key.slice('selected.'.length))
      .filter(Boolean)
    const fallback = inLocale(url, LIST_PATH)
    const requested = new URL(form.returnTo || fallback, 'http://ket.local')
    const returnTo = requested.pathname === LIST_PATH ? `${requested.pathname}${requested.search}` : fallback
    if (!ids.length) return seeOther(returnTo)
    if (form.action !== 'archive' && form.action !== 'restore')
      return text('Unknown bulk action', { status: 400 })
    const result = (await ctx.call(BULK_FN, { ids, active: form.action === 'restore' }, url, req)) as {
      ok?: boolean
    }
    if (result.ok === false) return text('Invalid bulk selection', { status: 400 })
    return seeOther(returnTo)
  }
