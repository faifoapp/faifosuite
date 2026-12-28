import { type Route, type ServeContext, text } from '@faifoapp/ketjs'
import { recordModalCreateHref } from '../../../../ui/record-islands.tsx'
import { inScope } from '../../../../ui/scope.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { optionalRead } from '../../../backend/optional-read.ts'
import type { PageBlock, PageData } from '../../components/page-data.ts'
import { accountingPageView } from '../../components/page-view.tsx'
import { configurationContext } from '../../configuration-record.ts'
import { accountingListRoutes } from '../../list-route.ts'
import { accountingClientPage, forbidden, listReturn, requireFunction } from '../../page.ts'
import { type AnyRow, crossSite, rejection, succeeded } from '../../route-kit.ts'
import { closePeriodListSearch } from '../../search.ts'
import { checklistBlock, CLOSE_STATES, closeTone, controlsBlock, evidenceBlock } from './blocks.ts'
import { closeLinks, evidenceDocuments, syncLocalEvidence } from './links.ts'
import { CLOSE_PERIOD_KIND, CLOSES_PATH } from './paths.ts'

/** The three writes that ask for a reason first; `?dialog=<name>` opens the question. */
const QUESTIONS = ['soft', 'hard', 'reopen'] as const
type Question = (typeof QUESTIONS)[number]

/** The function a posted form means, and its input. */
const commandOf = (id: string, form: Record<string, string>): [name: string, args: AnyRow] => {
  // Each ticked box posts its own name: kind.<kind> and poster.<user id>.
  const ticked = (prefix: string) =>
    Object.keys(form)
      .filter((key) => key.startsWith(prefix) && form[key])
      .map((key) => key.slice(prefix.length))
  const expectedRevision = Number(form.expectedRevision)
  switch (form.action) {
    case 'controls':
      return [
        'account.setClosePeriodControls',
        { id, lockedKinds: ticked('kind.'), softPosters: ticked('poster.'), expectedRevision },
      ]
    case 'refresh':
      return ['account.refreshClosePeriod', { id }]
    case 'reopen':
      return ['account.reopenClosePeriod', { id, expectedRevision, reason: form.reason }]
    default:
      return ['account.closePeriod', { id, mode: form.mode || 'soft', expectedRevision, reason: form.reason }]
  }
}

const questionOf = (form: Record<string, string>): Question | null =>
  form.action === 'reopen'
    ? 'reopen'
    : form.action === 'controls' || form.action === 'refresh'
      ? null
      : form.mode === 'hard'
        ? 'hard'
        : 'soft'

export const routes = {
  ...accountingListRoutes({
    path: CLOSES_PATH,
    needs: 'account.listClosePeriods',
    spec: closePeriodListSearch,
    marker: 'account-close',
    words: {
      title: 'close.title',
      empty: 'close.empty',
      emptyHint: 'close.emptyHint',
      create: 'close.create',
    },
    columns: (_) => [
      {
        key: 'period',
        label: _('account_backend.close.period'),
        priority: 'primary',
        format: { kind: 'text', field: 'period' },
        sortKey: 'periodKey',
      },
      {
        key: 'range',
        label: _('account_backend.close.range'),
        width: 'wide',
        format: { kind: 'text', field: 'range' },
      },
      {
        key: 'state',
        label: _('account_backend.field.state'),
        kind: 'status',
        format: {
          kind: 'status',
          field: 'state',
          tones: Object.fromEntries(
            CLOSE_STATES.map((state) => [
              state,
              { label: _(`account_backend.wave1.state.${state}`), tone: closeTone(state) },
            ]),
          ),
        },
      },
      {
        key: 'blockers',
        label: _('account_backend.close.blockers'),
        align: 'end',
        format: { kind: 'text', field: 'blockers' },
      },
    ],
    rows: async ({ ctx, url, req, _ }) => {
      const rows = (await ctx.call('account.listClosePeriods', {}, url, req)) as AnyRow[]
      return {
        rows,
        view: (row) => ({
          id: String(row.id),
          period: String(row.periodKey),
          range: `${String(row.dateFrom)} – ${String(row.dateTo)}`,
          state: String(row.state),
          blockers: String(row.blockerCount),
        }),
        summary: `${_('account_backend.close.summary')}: ${rows.length}`,
      }
    },
    open: (url) => ({
      kind: 'page',
      path: inScope(url, CLOSES_PATH).replace(CLOSES_PATH, `${CLOSES_PATH}/{id}`),
    }),
    create: {
      needs: 'account.createClosePeriod',
      href: (url) => recordModalCreateHref(url, { kind: CLOSE_PERIOD_KIND }),
    },
  }),
  [`${CLOSES_PATH}/{id}/context`]: configurationContext({
    needs: 'account.listClosePeriods',
    save: 'account.createClosePeriod',
    words: ['account_backend.', 'account.error.'],
    // Only a new period opens over the list; an existing one is a page.
    find: async () => undefined,
    values: () => ({ periodKey: '', dateFrom: '', dateTo: '' }),
  }),
  [`${CLOSES_PATH}/{id}`]:
    (ctx: ServeContext): Route =>
    async (url, req, params) => {
      if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
      await requireFunction(ctx, 'account.getClosePeriod', url, req)
      const path = `${CLOSES_PATH}/${encodeURIComponent(params.id!)}`
      const back = listReturn(url, CLOSES_PATH, params.id)
      const here = back.keep(inScope(url, path))
      let errors: string[] | undefined
      let reason = ''
      let refused: Question | null = null
      if (req.method === 'POST') {
        if (crossSite(req)) return forbidden()
        const form = await readForm(req)
        // Closing reads the evidence too, so both start from what the standard says now.
        if (!['reopen', 'controls'].includes(String(form.action)))
          await syncLocalEvidence(ctx, params.id!, url, req)
        const [name, args] = commandOf(params.id!, form)
        const result = await ctx.call(name, args, url, req)
        if (succeeded(result)) return seeOther(here)
        errors = rejection(result, ctx.translate(ctx.localeOf(url, req)), form).messages
        refused = questionOf(form)
        reason = form.reason ?? ''
      }
      const {
        period,
        steps,
        evidence = [],
      } = (await ctx.call('account.getClosePeriod', { id: params.id }, url, req)) as {
        period: AnyRow | null
        steps: AnyRow[]
        evidence?: AnyRow[]
      }
      if (!period) return text('Not found', { status: 404 })
      return accountingClientPage<PageData>(ctx, url, req, {
        title: 'account_backend.close.title',
        active: CLOSES_PATH,
        view: accountingPageView,
        prepare: async (_) => {
          const t = (key: string) => _(`account_backend.${key}`)
          const [sets, closes, reopens, refreshes] = await Promise.all(
            [
              'account.setClosePeriodControls',
              'account.closePeriod',
              'account.reopenClosePeriod',
              'account.refreshClosePeriod',
            ].map((name) => ctx.allows(name, url, req)),
          )
          // Only whoever may set the controls gets everyone; a reader gets the people they name.
          const named = Array.isArray(period.softPosters) ? period.softPosters.map(String) : []
          const from = String(period.dateFrom).slice(0, 10)
          const to = String(period.dateTo).slice(0, 10)
          const [people, counts, links, documents] = await Promise.all([
            sets || named.length
              ? optionalRead<AnyRow[]>(
                  ctx,
                  'user.listUsers',
                  sets ? {} : { ids: named, includeArchived: true },
                  url,
                  req,
                  [],
                )
              : [],
            optionalRead<AnyRow[]>(
              ctx,
              'stock.getCountSettlementWarning',
              { dateTo: period.dateTo },
              url,
              req,
              [],
            ),
            closeLinks(ctx, url, req, from, to),
            evidenceDocuments(ctx, url, req, evidence),
          ])
          const open: Question[] =
            period.state === 'hard_closed'
              ? []
              : period.state === 'soft_closed'
                ? reopens
                  ? ['reopen']
                  : []
                : closes
                  ? ['soft', 'hard']
                  : []
          const wanted = refused ?? url.searchParams.get('dialog')
          const asked = open.find((question) => question === wanted)
          const blocks: PageBlock[] = []
          if (counts.length)
            blocks.push({
              kind: 'notice',
              tone: 'warning',
              title: t('close.countWarning'),
              message: '',
              links: counts.map((row) => ({
                text: String(row.name),
                href: inScope(
                  url,
                  `/admin/stock/counts?record=${encodeURIComponent(`stock.countSession:${String(row.id)}`)}`,
                ),
              })),
            })
          if (errors && !asked)
            blocks.push({
              kind: 'notice',
              tone: 'danger',
              title: t('close.blocked'),
              message: errors.join(' · '),
            })
          blocks.push(
            {
              kind: 'totals',
              items: (
                [
                  ['blockers', 'blockerCount'],
                  ['version', 'checklistVersion'],
                  ['revision', 'revision'],
                ] as const
              ).map(([key, held]) => ({ id: key, label: t(`close.${key}`), value: String(period[held]) })),
            },
            checklistBlock(_, steps, links),
          )
          if (evidence.length) blocks.push(evidenceBlock(_, evidence, documents))
          // A hard close ends the controls with everything else.
          if (period.state !== 'hard_closed')
            blocks.push(
              controlsBlock(_, period, {
                sets: Boolean(sets),
                people: people.map((row) => ({
                  id: String(row.id),
                  name: String(row.name ?? row.login ?? row.id),
                })),
                action: here,
              }),
            )
          return {
            title: `${t('close.period')} ${String(period.periodKey)} · ${from} – ${to}`,
            back: back.href,
            status: {
              label: t(`wave1.state.${String(period.state)}`),
              tone: closeTone(period.state),
            },
            actions: open.map((question) => ({
              label: t(`close.${question}`),
              href: back.keep(inScope(url, `${path}?dialog=${question}`)),
              variant: question === 'hard' ? ('secondary' as const) : ('primary' as const),
            })),
            commands:
              refreshes && period.state !== 'hard_closed'
                ? [{ label: t('close.refresh'), action: here, hidden: { action: 'refresh' } }]
                : [],
            blocks,
            confirm: asked
              ? {
                  id: `close-${asked}`,
                  title: t(`close.${asked}`),
                  message: t('close.actionsHint'),
                  closeHref: here,
                  closeLabel: t('action.cancelEdit'),
                  action: here,
                  submit: t(`close.${asked}`),
                  hidden: {
                    action: asked === 'reopen' ? 'reopen' : 'close',
                    ...(asked === 'reopen' ? {} : { mode: asked }),
                    expectedRevision: String(period.revision),
                  },
                  errors,
                  fields: [
                    {
                      name: 'reason',
                      label: t('field.reason'),
                      type: 'textarea',
                      required: true,
                      value: reason,
                    },
                  ],
                }
              : undefined,
          }
        },
      })
    },
}
