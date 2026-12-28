import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { rowListLabels, rowListReadRoute } from '../../../backend/row-list-islands.ts'
import { rowListTarget } from '../../../backend/row-list-read.ts'
import { inScope } from '../../../../ui/scope.ts'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { BULK_FN, LIST_FN, LIST_PATH, PARTNER_WORDS, READ_PATH, SAVE_FN, partnerPath } from '../../paths.ts'
import { partnerBar } from './bar.ts'
import { bulkSelection } from './bulk.ts'
import { partnerColumns } from './columns.ts'
import { queryOf } from './query.ts'
import { readPartners } from './read.ts'
import { partnersScreen } from './shell.tsx'

/** The partner directory: the frame, title and commands from the server, the rows from the islands. */
export const partnersRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows(LIST_FN, url, req))) return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: 'partner_backend.screen.title',
      view: partnersScreen,
      words: PARTNER_WORDS,
      prepare: async (_, client) => {
        const target = rowListTarget(url, `${url.pathname}${url.search}`, LIST_PATH)!
        const query = queryOf(target)
        const href = `${target.pathname}${target.search}`
        const createHref = (await ctx.allows(SAVE_FN, url, req))
          ? inScope(url, `${partnerPath('new')}${query.role ? `?role=${query.role}` : ''}`)
          : null
        const selection = (await ctx.allows(BULK_FN, url, req)) ? bulkSelection(_, target, query) : null
        const list: RowListProps = {
          read: inScope(url, READ_PATH),
          href,
          marker: 'partner-directory',
          lang: _.locale === 'en' ? 'en' : 'vi',
          columns: partnerColumns(_, query.cols.includes('id')),
          labels: rowListLabels(_, {
            empty: _('partner_backend.screen.empty'),
            emptyHint: _('partner_backend.screen.emptyHint'),
            announce: _('partner_backend.screen.announce'),
            announceNone: _('partner_backend.screen.announceNone'),
            create: _('partner_backend.action.create'),
          }),
          controls: { kind: 'bar', config: partnerBar(_, target, query) },
          open: { kind: 'page', path: inScope(url, `${LIST_PATH}/{id}`).replace('%7Bid%7D', '{id}') },
          createHref,
          // The columns, the role a new partner starts with and the bulk commands belong to the
          // page around the rows, so an address that changes one opens the page again.
          pin: ['cols', 'role', 'archived', 'groupBy'],
          ...(selection ? { selection: { formId: selection.formId } } : {}),
        }
        const initial = client ? await readPartners(ctx, url, req, href) : null
        return { list: initial ? { ...list, initial } : list, createHref, selection }
      },
    })
  }

/** One page of partners for the islands, answered to whoever may open the list. */
export const partnersReadRoute = rowListReadRoute(readPartners)
