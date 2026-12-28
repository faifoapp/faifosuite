/**
 * The accounting overview.
 *
 * What replaced the card grid that used to be here: that screen counted the
 * lists it linked to, which is navigation the sidebar already provides, and told
 * nobody whether the month had gone well. This one answers that from the ledger
 * — the same posted moves the trial balance reports, so a figure here and a
 * report one click away agree or one of them is wrong.
 *
 * Every number arrives computed. The screen decides arrangement and wording and
 * nothing else, which is why the comparison logic is `changeOf` in the kit
 * rather than arithmetic scattered through the markup: whether a change is good
 * news depends on the metric, and total liabilities falling is the case that
 * catches a dashboard out.
 */

import type { Translator } from '@faifoapp/ketjs'
import { html, type JSXChild, type TemplateResult, trustedMarkup } from '@faifoapp/ketjs-view'
import { chart as Chart, type ChartBar, type ChartKey } from '../../../../ui/charts.tsx'
import {
  BarChart,
  CardGrid,
  Delta,
  emptyState,
  formatMoney,
  icon,
  Metric,
  Section,
} from '../../../../ui/client/kit.ts'
import { DashboardPage } from '../../../../ui/dashboard-page.tsx'
import { datePicker as DatePicker, type DatePickerField } from '../../../../ui/date-picker.tsx'
import { dataTable, type Frame, shell, stack, Surface } from '../../../../ui/page-kit.ts'
import { columns } from '../../../../ui/surfaces.tsx'
import { timeframeFilter as TimeframeFilter, type TimeframeOption } from '../../../../ui/timeframe.tsx'
import { moneyMinor, roundedQuotient, scaleOf } from '../../../account/money.ts'

type Row = Record<string, unknown>

/** A chart the route already resolved to its island, with the legend that survives without it. */
export type OverviewChart = { markup: string | null; keys: readonly ChartKey[] }

/** The overview as plain data: the document and the client view draw the same page from it. */
export type AccountingOverviewData = {
  /** The date filter asks the screen's own path. */
  action: string
  /** Every window on offer, as links; the one showing is marked. */
  windows: TimeframeOption[]
  /**
   * The dates that narrow a year. A GET form replaces the whole query string with its own fields,
   * so the scope travels as hidden fields. Null for a relative window, which is already exact.
   */
  narrow: Readonly<Record<string, string>> | null
  fields: readonly [DatePickerField, DatePickerField]
  /** `account.performance` over the window, and over the window before it. */
  current: Row
  previous: Row
  /** `account.position` as at the end of the window, and as at the day before it opened. */
  position: Row
  opening: Row
  openItems: Row
  cashFlow: Row
  revenue: OverviewChart
  mix: OverviewChart
  currency: unknown
  standard: string
  /** The reports behind the figures over the same window; `{id}` stands for the account or partner. */
  links: { ledger: string; partner: string; trialBalance: string }
}

const n = (value: unknown): number => Number(value ?? 0)

/**
 * A percentage, or a word saying there is none.
 *
 * `changeOf` returns a null ratio when the previous period was zero, and there
 * is no honest percentage to print for that — a first month of trading did not
 * grow by 0%, it has nothing to have grown from.
 */
const percent = (_: Translator, ratio: number | null): string =>
  ratio === null
    ? _('account_backend.overview.noComparison')
    : `${ratio > 0 ? '+' : ''}${(ratio * 100).toFixed(1)}% ${_('account_backend.overview.versusPrevious')}`

const trend = (
  _: Translator,
  current: unknown,
  previous: unknown,
  better: 'higher' | 'lower',
  currency: unknown,
): JSXChild => {
  const scale = scaleOf(currency)
  const currentMinor = moneyMinor(current, scale)
  const previousMinor = moneyMinor(previous, scale)
  const moved = currentMinor - previousMinor
  const direction = moved > 0n ? 'up' : moved < 0n ? 'down' : 'flat'
  const sentiment =
    direction === 'flat' ? 'neutral' : (direction === 'up') === (better === 'higher') ? 'good' : 'bad'
  const previousMagnitude = previousMinor < 0n ? -previousMinor : previousMinor
  const ratio =
    previousMagnitude === 0n
      ? null
      : Number(roundedQuotient(moved * 1_000_000n, previousMagnitude)) / 1_000_000
  const change = { ratio, direction, sentiment } as const
  return <Delta label={percent(_, change.ratio)} direction={change.direction} sentiment={change.sentiment} />
}

const ratioText = (_: Translator, value: unknown): string =>
  value === null || value === undefined
    ? _('account_backend.overview.noComparison')
    : `${(n(value) * 100).toFixed(1)}%`

const openRecord = (path: string, id: unknown) => path.replace('{id}', encodeURIComponent(String(id)))

const plot = (chart: OverviewChart): JSXChild | null =>
  chart.markup === null ? null : html`${trustedMarkup(chart.markup)}`

const kpis = (_: Translator, o: AccountingOverviewData): TemplateResult => {
  const cards: Array<{
    id: string
    label: string
    value: unknown
    was: unknown
    better: 'higher' | 'lower'
  }> = [
    {
      id: 'revenue',
      label: _('account_backend.overview.revenue'),
      value: o.current.revenue,
      was: o.previous.revenue,
      better: 'higher',
    },
    {
      id: 'profit',
      label: _('account_backend.overview.profit'),
      value: o.current.profit,
      was: o.previous.profit,
      better: 'higher',
    },
    {
      id: 'cash',
      label: _('account_backend.overview.cash'),
      value: o.position.cash,
      was: o.opening.cash,
      better: 'higher',
    },
    {
      id: 'assets',
      label: _('account_backend.overview.assets'),
      value: o.position.assets,
      was: o.opening.assets,
      better: 'higher',
    },
    {
      // Liabilities are the card that makes the direction/sentiment split earn
      // its keep: this one falling is the good news, and an arrow coloured by
      // direction alone painted it the same red as revenue falling.
      id: 'liabilities',
      label: _('account_backend.overview.liabilities'),
      value: o.position.liabilities,
      was: o.opening.liabilities,
      better: 'lower',
    },
  ]
  return (
    <CardGrid
      items={cards}
      id={(card) => card.id}
      card={(card) => (
        <Metric
          label={card.label}
          value={formatMoney(_, card.value, o.currency)}
          trend={trend(_, card.value, card.was, card.better, o.currency)}
          tone="money"
          href={o.links.trialBalance}
        />
      )}
    />
  )
}

const expenses = (_: Translator, o: AccountingOverviewData): TemplateResult => {
  const rows = (o.current.expenseByAccount as Row[] | undefined) ?? []
  const amountById = new Map(rows.map((row) => [String(row.accountId), row.amount]))
  const bars: ChartBar[] = rows.map((row) => ({
    id: String(row.accountId),
    label: `${row.code} · ${row.name}`,
    value: n(row.amount),
    href: openRecord(o.links.ledger, row.accountId),
  }))
  return (
    <BarChart
      bars={bars}
      value={(bar) => formatMoney(_, amountById.get(bar.id) ?? bar.value, o.currency)}
      empty={_('account_backend.overview.noExpense')}
    />
  )
}

/** One side of the open items: what is owed, and who owes most of it. */
const owed = (_: Translator, side: Row, currency: unknown, empty: string, path: string): TemplateResult => {
  const partners = (side.partners as Row[] | undefined) ?? []
  if (!partners.length) return emptyState(empty, '', { icon: icon('receipt') })
  return dataTable(_, {
    rows: partners,
    id: (row: Row) => String(row.partnerId),
    // The statement behind a balance, per partner: the same rule the trial
    // balance follows, that a total nobody can open is a number to trust blindly.
    rowHref: (row: Row) => openRecord(path, row.partnerId),
    columns: [
      {
        key: 'name',
        label: _('account_backend.overview.partner'),
        priority: 'primary',
        cell: (row: Row) => String(row.name),
      },
      {
        key: 'total',
        label: _('account_backend.overview.outstanding'),
        align: 'end',
        kind: 'currency',
        cell: (row: Row) => formatMoney(_, row.total, currency),
      },
      {
        key: 'overdue',
        label: _('account_backend.overview.overdue'),
        align: 'end',
        kind: 'currency',
        cell: (row: Row) => formatMoney(_, row.overdue, currency),
      },
    ],
  })
}

export const accountingOverviewView = (
  _: Translator,
  frame: Frame,
  options: AccountingOverviewData,
): TemplateResult => {
  const page = { ...frame, chrome: null }
  const money = (value: unknown) => formatMoney(_, value, options.currency)
  const cashRows = [
    { id: 'sales', label: _('account_backend.overview.cashSales'), amount: options.cashFlow.sales },
    {
      id: 'purchases',
      label: _('account_backend.overview.cashPurchases'),
      amount: options.cashFlow.purchases,
    },
    {
      id: 'operating',
      label: _('account_backend.overview.cashOperating'),
      amount: options.cashFlow.operating,
    },
    { id: 'other', label: _('account_backend.overview.cashOther'), amount: options.cashFlow.other },
    { id: 'net', label: _('account_backend.overview.cashNet'), amount: options.cashFlow.net },
  ]

  /** Total, not yet due, overdue — the three numbers an aging is, said once. */
  const aging = (side: Row): string =>
    `${_('account_backend.overview.outstanding')}: ${money(side.total)} · ${_(
      'account_backend.overview.notYetDue',
    )}: ${money(side.current)} · ${_('account_backend.overview.overdue')}: ${money(side.overdue)}`

  const receivable = options.openItems.receivable as Row
  const payable = options.openItems.payable as Row

  return shell(
    _,
    _('account_backend.overview.title'),
    <DashboardPage
      variant="operational"
      frame={page}
      title={_('account_backend.overview.title')}
      body={stack(
        [
          <Section
            title={_('account_backend.overview.period')}
            description={_('account_backend.overview.periodHint')}
            body={
              <Surface
                padding="compact"
                body={stack([
                  <TimeframeFilter
                    id="accounting-period"
                    label={_('account_backend.overview.period')}
                    range={`${options.fields[0].value} → ${options.fields[1].value}`}
                    options={options.windows}
                  />,
                  // The date fields belong to a year and appear with one.
                  //
                  // A relative window is already exact — "the last 30 days"
                  // has nothing left to narrow, and a pair of dates sitting
                  // under it invited the reader to edit numbers that the
                  // next click would overwrite. A year is the coarse frame
                  // that does have something inside it worth narrowing, and
                  // a typed range is what narrowing it produces, so the
                  // fields stay while that range is what is showing.
                  ...(options.narrow
                    ? [
                        <DatePicker
                          action={options.action}
                          hidden={options.narrow}
                          label={_('account_backend.overview.custom')}
                          fields={options.fields}
                          submit={_('account_backend.action.calculate')}
                        />,
                      ]
                    : []),
                ])}
              />
            }
          />,
          <Section
            title={_('account_backend.overview.headline')}
            // The standard the figures are reported under; the page header carries only the title.
            description={`${_('account_backend.overview.headlineHint')} · ${options.standard}`}
            body={kpis(_, options)}
          />,
          <Section
            title={_('account_backend.overview.revenueTrend')}
            description={_('account_backend.overview.revenueTrendHint')}
            body={
              <Surface
                body={
                  <Chart
                    plot={plot(options.revenue)}
                    keys={options.revenue.keys}
                    kind="line"
                    empty={_('account_backend.overview.noRevenue')}
                  />
                }
              />
            }
          />,
          // Where the money came from and where it went, side by side:
          // the two are read against each other, and stacked they were a
          // scroll apart.
          columns([
            <Section
              title={_('account_backend.overview.mix')}
              description={`${_('account_backend.overview.revenue')}: ${money(options.current.revenue)}`}
              body={
                <Surface
                  body={
                    <Chart
                      plot={plot(options.mix)}
                      keys={options.mix.keys}
                      kind="doughnut"
                      empty={_('account_backend.overview.noRevenue')}
                    />
                  }
                />
              }
            />,
            <Section
              title={_('account_backend.overview.expenses')}
              description={`${_('account_backend.overview.totalExpense')}: ${money(
                options.current.expense,
              )} · ${_('account_backend.overview.grossMargin')}: ${ratioText(
                _,
                options.current.grossMargin,
              )} (${_('account_backend.overview.previous')}: ${ratioText(_, options.previous.grossMargin)})`}
              body={<Surface body={expenses(_, options)} />}
            />,
          ]),
          <Section
            title={_('account_backend.overview.receivable')}
            description={aging(receivable)}
            body={
              <Surface
                padding="none"
                body={owed(
                  _,
                  receivable,
                  options.currency,
                  _('account_backend.overview.noReceivable'),
                  options.links.partner,
                )}
              />
            }
          />,
          <Section
            title={_('account_backend.overview.payable')}
            description={aging(payable)}
            body={
              <Surface
                padding="none"
                body={owed(
                  _,
                  payable,
                  options.currency,
                  _('account_backend.overview.noPayable'),
                  options.links.partner,
                )}
              />
            }
          />,
          <Section
            title={_('account_backend.overview.cashFlow')}
            description={_('account_backend.overview.cashFlowHint')}
            body={
              <Surface
                padding="none"
                body={dataTable(_, {
                  rows: cashRows,
                  id: (row) => row.id,
                  columns: [
                    {
                      key: 'label',
                      label: _('account_backend.overview.movement'),
                      priority: 'primary',
                      cell: (row) => row.label,
                    },
                    {
                      key: 'amount',
                      label: _('account_backend.field.balance'),
                      align: 'end',
                      kind: 'currency',
                      cell: (row) => money(row.amount),
                    },
                  ],
                })}
              />
            }
          />,
        ],
        'loose',
      )}
    />,
    { ...page, topbar: false },
  )
}
