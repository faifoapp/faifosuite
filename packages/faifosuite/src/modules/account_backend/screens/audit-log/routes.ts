import { type Route, type ServeContext, text } from '@faifoapp/ketjs'
import { movedForm } from '../../configuration-record.ts'
import { accountingListRoutes } from '../../list-route.ts'
import { forbidden, recordContextAnswer } from '../../page.ts'
import { AUDIT_ACTIONS, auditEventListSearch } from '../../search.ts'
import { labelOf } from '../shared.tsx'
import { AUDIT_EVENT_KIND, AUDIT_LOG_PATH } from './paths.ts'
import { readAuditLog } from './read.ts'

const needs = 'account.listAuditEvents'
const tone = (action: string) =>
  action === 'posted' ? 'positive' : action === 'reversed' ? 'warning' : 'neutral'

export const routes = {
  ...accountingListRoutes({
    path: AUDIT_LOG_PATH,
    needs,
    spec: auditEventListSearch,
    marker: 'account-audit',
    words: { title: 'audit.title', empty: 'audit.empty', emptyHint: 'audit.emptyHint' },
    columns: (_) => [
      {
        key: 'createdAt',
        label: _('account_backend.audit.when'),
        priority: 'primary',
        width: 'medium',
        format: { kind: 'text', field: 'when' },
        sortKey: 'createdAt',
      },
      {
        key: 'actorName',
        label: _('account_backend.audit.actor'),
        format: { kind: 'text', field: 'actorName' },
      },
      {
        key: 'action',
        label: _('account_backend.audit.action'),
        kind: 'status',
        format: {
          kind: 'status',
          field: 'action',
          tones: Object.fromEntries(
            AUDIT_ACTIONS.map((action) => [
              action,
              { label: labelOf(_, 'auditAction', action), tone: tone(action) },
            ]),
          ),
        },
      },
      {
        key: 'subject',
        label: _('account_backend.audit.subject'),
        width: 'wide',
        format: { kind: 'text', field: 'subject' },
      },
      {
        key: 'accountingDate',
        label: _('account_backend.field.accountingDate'),
        format: { kind: 'text', field: 'accountingDate' },
        sortKey: 'accountingDate',
      },
      {
        key: 'reason',
        label: _('account_backend.audit.reason'),
        width: 'wide',
        format: { kind: 'text', field: 'reason' },
      },
    ],
    rows: async (read) => {
      const { _ } = read
      const { rows } = await readAuditLog(read)
      const count = (action: string) => rows.filter((row) => row.action === action).length
      return {
        rows,
        view: (row) => ({
          id: String(row.id),
          when: String(row.when),
          actorName: String(row.actorName),
          action: String(row.action),
          subject: `${labelOf(_, 'auditSubject', row.subjectType)} · ${String(row.subjectName)}`,
          accountingDate: String(row.accountingDate ?? '—').slice(0, 10),
          reason: String(row.reason ?? '—'),
        }),
        summary: [
          `${_('account_backend.audit.summary.total')}: ${rows.length}`,
          `${_('account_backend.audit.summary.posted')}: ${count('posted')}`,
          `${_('account_backend.audit.summary.reversed')}: ${count('reversed')}`,
        ].join(' · '),
      }
    },
    open: () => ({ kind: 'record', record: AUDIT_EVENT_KIND }),
    // `?event={id}` opened an event before it was a record modal.
    moved: ({ url }) => movedForm(url, { path: AUDIT_LOG_PATH, kind: AUDIT_EVENT_KIND, edit: 'event' }),
  }),
  [`${AUDIT_LOG_PATH}/{id}/context`]:
    (ctx: ServeContext): Route =>
    async (url, req, params) => {
      if (req.method !== 'GET') return text('GET', { status: 405 })
      if (!(await ctx.allows(needs, url, req))) return forbidden()
      const _ = ctx.translate(ctx.localeOf(url, req))
      const { rows, detail } = await readAuditLog({ ctx, url, req, _ })
      const event = rows.find((row) => String(row.id) === params.id)
      return event
        ? recordContextAnswer(ctx, url, req, detail(event), ['account_backend.audit.'])
        : text(_('account_backend.audit.notFound'), { status: 404 })
    },
}
