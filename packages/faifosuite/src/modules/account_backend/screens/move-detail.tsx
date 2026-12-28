import type { Translator } from '@faifoapp/ketjs'
import { Badge, ConfirmDialog, DescriptionList, Link, LinkButton, Surface } from 'faifo-design'
import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import { emptyState, notice as Notice } from '../../../ui/state.tsx'
import { icon } from '../../../ui/icons.ts'
import { formCluster as FormCluster } from '../../../ui/form.tsx'
import { code, inline } from '../../../ui/primitives.tsx'
import { dataTable, formatMoney, type Frame, RecordForm, shell, stack } from '../../../ui/page-kit.ts'
import { RecordPage } from '../../../ui/record-page.tsx'
import { section as Section } from '../../../ui/surfaces.tsx'
import { ConfirmForm } from '../../../ui/confirm-form.tsx'
import { addDecimals } from '../../account/money.ts'
import { labelOf, moveTitle } from './shared.tsx'
import { billMatchSection, type BillMatchSectionOptions } from './bill-match.tsx'

export type MoveDetailRow = Record<string, unknown>

export type MoveDetailRejection = {
  messages: string[]
  fields: Record<string, string>
  values: Record<string, string>
}

/** What this page asks about before doing it; `?dialog=` opens the question. */
export const MOVE_DIALOGS = ['cancel', 'reverse'] as const
export type MoveDialog = (typeof MOVE_DIALOGS)[number]

export type MoveDetailScreenOptions = {
  move: MoveDetailRow
  /** The partner's name, when the reader may see partners. */
  partnerName?: string
  dialog?: MoveDialog | null
  /** The catalogue's names for the lines' products, when the reader may see products. */
  productNames?: Record<string, string>
  linesGrid?: JSXChild
  partnerBalance?: MoveDetailRow
  canPost?: boolean
  canCancel?: boolean
  canReverse?: boolean
  lines: MoveDetailRow[]
  frame: Frame
  accountOptions: Array<{ value: string; label: string }>
  action: string
  /** The list it was opened from, when the reader may open that list. */
  returnHref?: string | null
  collaboration: JSXChild
  /** The transfer a stock-owned entry came from, when the viewer may open it. */
  stockSource?: { name: string; href: string }
  /** How a vendor bill compares with its purchase orders, when Purchasing is composed and readable. */
  billLineEditor?: string
  billMatch?: BillMatchSectionOptions
  printActions?: JSXChild
  rejected?: MoveDetailRejection
  lineId: string
  reversalId: string
}

const stateTone = (state: unknown) => (state === 'posted' ? ('positive' as const) : ('neutral' as const))

export const moveDetailScreen = (_: Translator, options: MoveDetailScreenOptions): TemplateResult => {
  const { move, lines } = options
  const draft = move.state === 'draft'
  const rejectedAccountId = options.rejected?.values.accountId
  const accountOptions =
    rejectedAccountId && !options.accountOptions.some((option) => option.value === rejectedAccountId)
      ? [{ value: rejectedAccountId, label: rejectedAccountId }, ...options.accountOptions]
      : options.accountOptions
  const accountLabels = new Map(accountOptions.map((option) => [option.value, option.label]))
  const residual = lines.reduce((total, line) => addDecimals(total, line.amountResidual ?? '0'), '0')
  const title = moveTitle(_, move)
  const inPlace = { unknownResult: _('account_backend.move.unknownResult') }
  const depreciation = move.sourceModule === 'account.asset'
  const showsPaymentState = move.moveType !== 'entry'
  const expectedRevision = String(move.revision ?? 0)
  const dialogHref = (name: MoveDialog) =>
    `${options.action}${options.action.includes('?') ? '&' : '?'}dialog=${name}`
  const mayCancel = draft && !depreciation && options.canCancel
  // An entry another module posted is undone by that module's own document, not here.
  const mayReverse = move.state === 'posted' && options.canReverse && (!move.sourceModule || depreciation)
  const dialog =
    (options.dialog === 'cancel' && mayCancel) || (options.dialog === 'reverse' && mayReverse)
      ? options.dialog
      : null
  const actionForms: JSXChild[] = draft
    ? [
        options.canPost ? (
          <RecordForm
            scope="account-move"
            action={options.action}
            submit={_('account_backend.action.post')}
            submitVariant="primary"
            layout="inline"
            inPlace={inPlace}
            hidden={{ action: 'post', expectedRevision }}
            fields={[]}
          />
        ) : null,
        mayCancel ? (
          <LinkButton
            label={_('account_backend.action.cancel')}
            href={dialogHref('cancel')}
            variant="secondary"
          />
        ) : null,
      ]
    : mayReverse
      ? [
          <LinkButton
            label={_('account_backend.action.reverse')}
            href={dialogHref('reverse')}
            variant="secondary"
          />,
        ]
      : []
  if (options.printActions !== undefined) actionForms.push(options.printActions)
  // One group, so the way back lines up with the commands.
  if (options.returnHref)
    actionForms.unshift(
      <LinkButton label={_('account_backend.document.back')} href={options.returnHref} variant="secondary" />,
    )
  const headerActions = inline([
    actionForms.length ? <FormCluster forms={actionForms} label={_('account_backend.move.actions')} /> : null,
    options.frame.extras?.['topbar.end'] ?? '',
  ])
  // A line keeps the name its document states; the catalogue's own name stands beside it.
  const productNames = options.productNames ?? {}
  const named = lines.some((line) => productNames[String(line.productId)])
  const table = lines.length
    ? dataTable(_, {
        rows: lines,
        id: (line) => String(line.id),
        responsive: 'stack',
        columns: [
          {
            key: 'name',
            label: _('account_backend.field.name'),
            cell: (line) => String(line.name),
            priority: 'primary',
          },
          ...(named
            ? [
                {
                  key: 'product',
                  label: _('account_backend.document.product'),
                  cell: (line: MoveDetailRow) => productNames[String(line.productId)] ?? '—',
                },
              ]
            : []),
          {
            key: 'account',
            label: _('account_backend.field.accountId'),
            cell: (line) => code(accountLabels.get(String(line.accountId)) ?? String(line.accountId)),
          },
          {
            key: 'debit',
            label: _('account_backend.field.debit'),
            cell: (line) => formatMoney(_, line.debit, move.currency),
            align: 'end',
            kind: 'currency',
          },
          {
            key: 'credit',
            label: _('account_backend.field.credit'),
            cell: (line) => formatMoney(_, line.credit, move.currency),
            align: 'end',
            kind: 'currency',
          },
          {
            key: 'residual',
            label: _('account_backend.field.residual'),
            cell: (line) => formatMoney(_, line.amountResidual, move.currency),
            align: 'end',
            kind: 'currency',
          },
        ],
      })
    : emptyState(_('account_backend.empty'), _('account_backend.emptyHint'), { icon: icon('banknote') })
  const byTax = new Map<string, string>()
  if (Array.isArray(move.taxBreakdown)) {
    for (const fact of move.taxBreakdown as MoveDetailRow[]) {
      const label = fact.amountType === 'percent' ? `${fact.rate}%` : String(fact.name)
      byTax.set(label, addDecimals(byTax.get(label) ?? '0', fact.amount ?? '0'))
    }
  } else {
    // Legacy/source documents have no rate snapshot: use their saved tax labels, never today's rate.
    for (const line of lines) {
      if (!String(line.id).startsWith(`${move.id}:tax`)) continue
      const label = String(line.name)
      byTax.set(
        label,
        addDecimals(byTax.get(label) ?? '0', addDecimals(line.debit ?? '0', line.credit ?? '0')),
      )
    }
  }
  const totals =
    move.moveType === 'entry'
      ? null
      : dataTable(_, {
          rows: [
            { id: 'untaxed', label: _('account_backend.document.untaxed'), amount: move.amountUntaxed },
            ...[...byTax].map(([label, amount], i) => ({ id: `tax-${i}`, label, amount })),
            { id: 'total', label: _('account_backend.document.total'), amount: move.amountTotal },
          ],
          id: (row) => row.id,
          responsive: 'stack',
          columns: [
            { key: 'label', label: _('account_backend.document.taxTotals'), cell: (row) => row.label },
            {
              key: 'amount',
              label: _('account_backend.document.amount'),
              cell: (row) => formatMoney(_, row.amount, move.currency),
              align: 'end',
            },
          ],
        })
  const { partnerBalance: balance } = options
  const partnerBalance = balance ? (
    <Section
      title={_('account_backend.document.partnerBalance')}
      body={
        <DescriptionList
          columns={1}
          items={(['receivable', 'overdueReceivable', 'payable', 'overduePayable'] as const).map((key) => ({
            id: key,
            label: _(`account_backend.document.${key}`),
            value: formatMoney(_, balance[key], move.currency),
          }))}
        />
      }
    />
  ) : null
  const confirmFormId = 'account-move-confirm-form'
  const question = dialog ? (
    <ConfirmDialog
      id="account-move-confirm"
      title={_(`account_backend.move.confirm.${dialog}.title`)}
      message={_(`account_backend.move.confirm.${dialog}.message`)}
      closeHref={options.action}
      closeLabel={_('account_backend.move.confirm.keep')}
      confirmLabel={_(`account_backend.move.confirm.${dialog}.title`)}
      confirmForm={confirmFormId}
      details={
        <ConfirmForm
          id={confirmFormId}
          action={options.action}
          unknownResult={inPlace.unknownResult}
          fields={
            dialog === 'cancel'
              ? { action: 'cancel', expectedRevision }
              : {
                  action: 'reverse',
                  reversalId: depreciation
                    ? String(move.reversedById || options.reversalId)
                    : options.reversalId,
                }
          }
        />
      }
    />
  ) : null
  const page = (
    <RecordPage
      variant="operational"
      context={null}
      scope="account-document-record-page"
      title={title}
      status={inline([
        <Badge
          label={labelOf(_, 'moveState', move.state)}
          tone={stateTone(move.state)}
          value={String(move.state)}
        />,
        ...(showsPaymentState
          ? [
              <Badge
                label={labelOf(_, 'paymentState', move.paymentState)}
                tone={move.paymentState === 'paid' ? 'positive' : 'warning'}
                value={String(move.paymentState)}
              />,
            ]
          : []),
      ])}
      actions={headerActions}
      // Who the document is with and the reference it was posted under: its identity, in one line of facts.
      meta={[
        options.partnerName,
        move.ref,
        labelOf(_, 'moveType', move.moveType),
        `${_('account_backend.field.amountTotal')}: ${formatMoney(_, move.amountTotal, move.currency)}`,
        draft ? null : `${_('account_backend.field.residual')}: ${formatMoney(_, residual, move.currency)}`,
      ]
        .filter(Boolean)
        .join(' · ')}
      body={stack(
        [
          options.rejected?.messages.length ? (
            <Notice
              tone="danger"
              title={_('account_backend.move.refused')}
              message={options.rejected.messages.join(' ')}
            />
          ) : null,
          options.stockSource ? (
            <Section
              title={_('account_backend.move.fromStockPicking')}
              body={
                <Surface
                  padding="compact"
                  body={<Link label={options.stockSource.name} href={options.stockSource.href} />}
                />
              }
            />
          ) : null,
          options.billLineEditor ? (
            <Link label={_('account_backend.billGrid.edit')} href={options.billLineEditor} />
          ) : null,
          options.billMatch && options.billMatch.match.status !== 'none'
            ? billMatchSection(_, { ...options.billMatch, inPlace })
            : null,
          options.linesGrid ? (
            <Surface
              title={_('account_backend.lines.title')}
              body={
                <RecordForm
                  id="account-document-lines"
                  scope="account-document-lines"
                  action={options.action}
                  submit={_('account_backend.document.save')}
                  submitVariant="primary"
                  inPlace={inPlace}
                  unsavedPrompt={_('account_backend.document.unsaved')}
                  initialDraft={Boolean(options.rejected?.values.lines)}
                  hidden={{
                    action: 'save-lines',
                    expectedRevision:
                      options.rejected?.values.action === 'save-lines'
                        ? (options.rejected.values.expectedRevision ?? expectedRevision)
                        : expectedRevision,
                  }}
                  fields={[
                    {
                      name: 'lines',
                      label: _('account_backend.lines.title'),
                      control: options.linesGrid,
                      standaloneControl: true,
                      span: 'full',
                      error: options.rejected?.fields.lines,
                    },
                  ]}
                  errors={
                    options.rejected?.values.action === 'save-lines' ? options.rejected.messages : undefined
                  }
                />
              }
            />
          ) : null,
          options.rejected?.values.action === 'save-lines' &&
          Object.keys(options.rejected.fields).some((key) => key.startsWith('lines.'))
            ? dataTable(_, {
                rows: Object.entries(options.rejected.fields)
                  .filter(([key]) => key.startsWith('lines.'))
                  .map(([field, message]) => ({ field, message })),
                id: (row) => row.field,
                columns: [
                  {
                    key: 'field',
                    label: _('account_backend.document.row'),
                    cell: (row) =>
                      /^\d+$/.test(row.field.split('.')[1] ?? '')
                        ? String(Number(row.field.split('.')[1]) + 1)
                        : '—',
                  },
                  { key: 'message', label: _('account_backend.move.refused'), cell: (row) => row.message },
                ],
              })
            : null,
          totals,
          <Section
            title={_(draft ? 'account_backend.document.preview' : 'account_backend.document.posted')}
            body={table}
          />,
        ],
        'loose',
      )}
      aside={stack([partnerBalance, options.collaboration], 'loose')}
      asideLabel={_('account_backend.move.collaboration')}
      slots={{ header: 'account.move-header', body: 'account.move-body' }}
    />
  )

  return shell(
    _,
    title,
    <>
      {page}
      {question}
    </>,
    {
      ...options.frame,
      topbar: false,
      titled: false,
    },
  )
}
