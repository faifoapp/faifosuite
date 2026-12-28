import { type Route, type ServeContext, text } from '@faifoapp/ketjs'
import type { TimeframeOption } from '../../../../ui/index.ts'
import { inScope, singleScopeFields } from '../../../../ui/scope.ts'
import { accountingClientPage, requireFunction } from '../../page.ts'
import { type AnyRow, initializeBooks } from '../../route-kit.ts'
import { overviewCharts, yearsOf } from './charts.ts'
import { OVERVIEW_PATH } from './paths.ts'
import { monthsOf, PERIOD_PRESETS, periodOf } from './period.ts'
import { type AccountingOverviewData, accountingOverviewView } from './view.tsx'

/** A year, or the typed range that narrowing one produces. Nothing else takes dates. */
const refinable = (preset: string): boolean => /^\d{4}$/.test(preset) || preset === 'custom'

export const routes = {
  [OVERVIEW_PATH]:
    (ctx: ServeContext): Route =>
    async (url, req) => {
      if (req.method !== 'GET') return text('GET', { status: 405 })
      await requireFunction(ctx, 'account.performance', url, req)
      await initializeBooks(ctx, url, req)
      const [requestScope, companies] = await Promise.all([
        ctx.scopeOf(url, req),
        ctx.call('company.listCompanies', {}, url, req) as Promise<AnyRow[]>,
      ])
      const company = companies.find((row) => String(row.id) === String(requestScope.company))
      const timezone = String(company?.accountingTimezone ?? 'Asia/Ho_Chi_Minh')
      const currency = company?.currency
      const period = periodOf(url, new Date(), timezone)
      const read = async (name: string, args: AnyRow): Promise<AnyRow> =>
        (await ctx.call(name, args, url, req)) as AnyRow
      // Nine reads, one round of latency. A balance is as at a date and a result is over a window,
      // so they are separate calls rather than one "dashboard" function: the same split the trial
      // balance and the general ledger already make, and the reason narrowing the filter cannot
      // make total assets shrink.
      const [current, previous, position, opening, timeline, openItems, cashFlow, setup, posted] =
        await Promise.all([
          read('account.performance', { dateFrom: period.from, dateTo: period.to }),
          read('account.performance', { dateFrom: period.previousFrom, dateTo: period.previousTo }),
          read('account.position', { asOf: period.to }),
          read('account.position', { asOf: period.previousTo }),
          read('account.revenueTimeline', { dateFrom: period.from, dateTo: period.to }),
          read('account.openItemSummary', { asOf: period.to, partnerLimit: 5 }),
          read('account.cashFlow', { dateFrom: period.from, dateTo: period.to }),
          read('account.getSetup', {}),
          // listMoves applies ledger scope and civil accounting dates before returning rows.
          // Its handler already loads the scoped ledger; reuse it for both month and year choices.
          ctx.call('account.listMoves', { state: 'posted', order: 'asc' }, url, req) as Promise<AnyRow[]>,
        ])
      // The comparison line has to be bucketed the way this one was, or the two are not comparable:
      // a previous window one day shorter would otherwise pick days where this picked months and
      // draw a shape that shares an axis with nothing.
      const previousTimeline = await read('account.revenueTimeline', {
        dateFrom: period.previousFrom,
        dateTo: period.previousTo,
        granularity: String(timeline.granularity ?? 'day'),
      })
      return accountingClientPage<AccountingOverviewData>(ctx, url, req, {
        title: 'account_backend.overview.title',
        view: accountingOverviewView,
        prepare: async (_) => {
          const charts = await overviewCharts(ctx, url, req, _, {
            currency,
            current,
            timeline,
            previousTimeline,
          })
          // A window travels by name, not by the dates it resolves to; a typed one is its dates.
          const windowHref = (name: string) =>
            inScope(
              url,
              `${OVERVIEW_PATH}?${new URLSearchParams({
                period: name,
                ...(name === 'custom' ? { dateFrom: period.fromDay, dateTo: period.toDay } : {}),
              })}`,
            )
          const option = (id: string, label: string, detail?: string): TimeframeOption => ({
            id,
            label,
            ...(detail ? { detail } : {}),
            href: windowHref(id),
            active: period.preset === id,
          })
          const windows = [
            ...PERIOD_PRESETS.map((name) => option(name, _(`account_backend.overview.preset.${name}`))),
            ...monthsOf(posted.map((move) => String(move.accountingDate ?? ''))).map((month) =>
              option(month, `${month.slice(5)}/${month.slice(0, 4)}`, _('account_backend.overview.byMonth')),
            ),
            ...yearsOf(String(posted[0]?.accountingDate ?? posted[0]?.date ?? ''), new Date(), timezone).map(
              (year) => option(String(year), String(year)),
            ),
          ]
          if (!windows.some((item) => item.active))
            windows.push(option(period.preset, `${period.fromDay} → ${period.toDay}`))
          // Every figure opens the report it adds up, over the same window.
          const report = (path: string, extra = '') =>
            inScope(url, `${path}?${extra}dateFrom=${period.fromDay}&dateTo=${period.toDay}`)
          return {
            action: OVERVIEW_PATH,
            windows,
            narrow: refinable(period.preset) ? singleScopeFields(url) : null,
            fields: [
              { name: 'dateFrom', label: _('account_backend.field.dateFrom'), value: period.fromDay },
              { name: 'dateTo', label: _('account_backend.field.dateTo'), value: period.toDay },
            ],
            current,
            previous,
            position,
            opening,
            openItems,
            cashFlow,
            revenue: charts.revenue,
            mix: charts.mix,
            currency,
            standard: String(setup.standard),
            links: {
              ledger: report('/admin/accounting/general-ledger', 'accountId={id}&').replace(
                '%7Bid%7D',
                '{id}',
              ),
              partner: report('/admin/accounting/partner-statement', 'partnerId={id}&').replace(
                '%7Bid%7D',
                '{id}',
              ),
              trialBalance: report('/admin/accounting/trial-balance'),
            },
          }
        },
      })
    },
}
