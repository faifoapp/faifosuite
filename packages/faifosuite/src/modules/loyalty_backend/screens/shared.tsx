// What several loyalty screens draw the same way: figures, badges and the ledger table. Nothing here
// reads data, so the client pages carry it too.
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import {
  badge,
  CardGrid,
  code,
  dataTable,
  Delta,
  emptyState,
  inFrameScope,
  linkButton,
  Metric,
  type DataTable,
  type Frame,
  type Tone,
} from '../../../ui/page-kit.ts'
import { selectionLabel } from '../../backend/screen-values.ts'

export type AnyRow = Record<string, unknown>

export const empty = (_: Translator) =>
  emptyState(_('loyalty_backend.empty.title'), _('loyalty_backend.empty.hint'))

/** A stable loyalty code in the reader's language; the code itself survives as data. */
export const labelOf = (_: Translator, group: string, value: unknown): string =>
  selectionLabel(_, 'loyalty_backend', group, value)

export const activeBadge = (_: Translator, active: unknown) =>
  active
    ? badge(_('loyalty_backend.state.active'), 'positive', 'active')
    : badge(_('loyalty_backend.state.archived'), 'neutral', 'archived')

type Stat = {
  id: string
  label: string
  value: string
  detail?: string | null
  tone?: Tone
}

/**
 * The row of figures a list opens with.
 *
 * They answer a question about the whole set — every wallet, the year's ledger —
 * not about the twenty rows below them, which is why they come from counts the
 * store ran rather than from the page. Above the filter, because the filter
 * changes them.
 */
export const statRow = (items: Stat[]): TemplateResult => (
  <CardGrid
    items={items}
    id={(item) => item.id}
    card={(item) => (
      <Metric label={item.label} value={item.value} detail={item.detail ?? null} tone={item.tone} />
    )}
  />
)

export const n = (value: unknown): number => Number(value ?? 0)

/** Grouped digits, because these are read by people counting money and points. */
export const figure = (value: unknown): string => n(value).toLocaleString('vi-VN')

export const percent = (part: unknown, whole: unknown): string =>
  n(whole) > 0 ? `${((n(part) / n(whole)) * 100).toFixed(1)}%` : '—'

/**
 * A movement, coloured the way a statement colours one.
 *
 * Green for points arriving and red for points leaving is the reader's
 * convention for credit and debit — it says which way the balance went, not
 * whether it going that way was a good thing.
 */
const movement = (value: unknown): TemplateResult => {
  const amount = n(value)
  return (
    <Delta
      label={`${amount > 0 ? '+' : ''}${figure(amount)}`}
      direction={amount > 0 ? 'up' : amount < 0 ? 'down' : 'flat'}
      sentiment={amount > 0 ? 'good' : amount < 0 ? 'bad' : 'neutral'}
    />
  )
}

/**
 * What kind of entry this is, at a glance.
 *
 * Earning and redeeming are the ordinary two; an adjustment was somebody's
 * decision and a reversal undoes one, so both are worth catching the eye of an
 * accountant reading down the column.
 */
const OPERATION_TONES: Record<string, Tone> = {
  earn: 'positive',
  redeem: 'info',
  adjust: 'warning',
  expire: 'neutral',
  reverse: 'danger',
}

const operationBadge = (_: Translator, operation: unknown) =>
  badge(
    labelOf(_, 'operation', operation),
    OPERATION_TONES[String(operation)] ?? 'neutral',
    String(operation),
  )

/**
 * Where a wallet stands, which is not the same question as whether it is on.
 *
 * Locked is a decision somebody made and can unmake; expired is a date that
 * passed. Showing both as "inactive" hides which one a support agent can fix.
 */
export const walletStateBadge = (_: Translator, wallet: AnyRow) => {
  if (!wallet.active) return badge(_('loyalty_backend.state.locked'), 'warning', 'locked')
  const expiresAt = wallet.expiresAt ? String(wallet.expiresAt) : null
  if (expiresAt && expiresAt <= new Date().toISOString())
    return badge(_('loyalty_backend.state.expired'), 'danger', 'expired')
  return badge(_('loyalty_backend.state.running'), 'positive', 'running')
}

/**
 * The ledger as a statement: what happened, to which wallet, and where it left
 * the balance.
 *
 * Two readers, one table. An operator gets the source key and a link into the
 * wallet; a customer reading their own history gets neither — the source is an
 * internal reference that means nothing to them, and the link goes somewhere
 * they cannot follow. `wallet` drops out on a wallet's own page, where a column
 * repeating the same code twenty times carries no information.
 */
export const ledgerTable = (
  _: Translator,
  rows: AnyRow[],
  options: { wallet?: boolean; admin?: boolean; frame?: Frame } = {},
) => dataTable(_, ledgerTableConfig(_, rows, options))

export const ledgerTableConfig = (
  _: Translator,
  rows: AnyRow[],
  options: { wallet?: boolean; admin?: boolean; frame?: Frame } = {},
): DataTable<AnyRow> => {
  const admin = options.admin !== false
  return {
    rows,
    id: (row) => String(row.id),
    columns: [
      {
        key: 'date',
        label: _('loyalty_backend.field.createdAt'),
        cell: (row) => String(row.createdAt),
        kind: 'date',
        priority: 'primary',
      },
      ...(options.wallet === false
        ? []
        : [
            {
              key: 'wallet',
              label: _('loyalty_backend.field.wallet'),
              cell: (row: AnyRow) =>
                admin && row.walletId
                  ? linkButton({
                      label: String(row.walletCode ?? row.walletId),
                      href: inFrameScope(
                        options.frame ?? {},
                        `/admin/loyalty/wallets/${String(row.walletId)}`,
                      ),
                      variant: 'tertiary',
                    })
                  : code(String(row.walletCode ?? row.walletId ?? '—')),
            },
          ]),
      {
        key: 'operation',
        label: _('loyalty_backend.field.operation'),
        cell: (row) => operationBadge(_, row.operation),
        kind: 'status',
      },
      {
        key: 'description',
        label: _('loyalty_backend.field.description'),
        cell: (row) => String(row.descriptionCode || labelOf(_, 'operation', row.operation)),
      },
      {
        key: 'amount',
        label: _('loyalty_backend.field.amount'),
        cell: (row) => figure(row.amount),
        align: 'end',
        kind: 'number',
      },
      {
        key: 'delta',
        label: _('loyalty_backend.field.balanceDelta'),
        cell: (row) => movement(row.balanceDelta),
        align: 'end',
      },
      ...(admin
        ? [
            {
              key: 'source',
              label: _('loyalty_backend.field.source'),
              // The type is what makes the id meaningful — an order id and a
              // job id look alike — but not every caller carries one, and
              // "undefined:abc" is worse than the id on its own.
              cell: (row: AnyRow) =>
                code(
                  [row.sourceType, row.sourceId ?? '—']
                    .filter((part) => part !== undefined && part !== null)
                    .map(String)
                    .join(':'),
                ),
              priority: 'tertiary' as const,
            },
          ]
        : []),
    ],
  }
}
