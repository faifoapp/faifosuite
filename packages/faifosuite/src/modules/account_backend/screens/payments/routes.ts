import { formatMoney, type FormField } from '../../../../ui/index.ts'
import { PARTNER_TYPES, PAYMENT_TYPES } from '../../../account/functions.ts'
import { readForm } from '../../../backend/forms.ts'
import { choices, optional } from '../../../backend/screen.ts'
import { partnerRelationControl } from '../../../partner_backend/relation-control.ts'
import { accountOptions, accountRelationControl } from '../../relation-control.ts'
import {
  accountChoices,
  accountLabel,
  accountName,
  type AnyRow,
  common,
  rejection,
  type Rejection,
  restore,
  succeeded,
  type Translator,
} from '../../route-kit.ts'
import { documentPaths } from '../document-list/routes.ts'
import { documentCreateRoutes } from '../document-form/routes.ts'
import { paymentFormView } from '../document-form/view.ts'
import { optionsOf } from '../index.ts'
import { paymentList } from './list.ts'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { randomUUID } from 'node:crypto'

/** Seed the payment form picker; collection totals use complete sources. */
const PAYMENT_PICKER_LIMIT = 200

const paths = documentPaths(paymentList)

/** The control accounts a payment can settle: receivables and payables, nothing else. */
const CONTROL_TYPES = ['asset_receivable', 'liability_payable']
const controlAccounts = (rows: AnyRow[]): AnyRow[] =>
  rows.filter((row) => CONTROL_TYPES.includes(String(row.accountType)))

const paymentFields = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  _: Translator,
  data: Awaited<ReturnType<typeof common>>,
  openItems: AnyRow[],
  rejected?: Rejection,
): Promise<FormField[]> => {
  const values = rejected?.values ?? {}
  const keepRow = (rows: AnyRow[], id: string, fallback: AnyRow): AnyRow[] =>
    id && !rows.some((row) => String(row.id) === id) ? [fallback, ...rows] : rows
  const partners = keepRow(data.partners, values.partnerId ?? '', {
    id: values.partnerId,
    name: values.partnerId,
  })
  const liquidityJournals = keepRow(
    data.journals.filter((journal) => ['bank', 'cash'].includes(String(journal.type))),
    values.journalId ?? '',
    { id: values.journalId, name: values.journalId },
  )
  const settleable = controlAccounts(data.accounts)
  const selectedAccount = data.accounts.find(
    (account) => String(account.id) === String(values.destinationAccountId ?? ''),
  )
  const destinationAccounts = keepRow(settleable, values.destinationAccountId ?? '', {
    id: values.destinationAccountId,
    code: values.destinationAccountId,
    name: selectedAccount ? accountName(_, selectedAccount) : values.destinationAccountId,
    accountType: selectedAccount?.accountType ?? '',
  })
  const reconciliationItems = keepRow(openItems, values.reconcileLineId ?? '', {
    id: values.reconcileLineId,
  })
  const fields: FormField[] = [
    { name: 'name', label: _('account_backend.field.name'), required: true },
    {
      name: 'paymentType',
      label: _('account_backend.field.paymentType'),
      type: 'select',
      options: optionsOf(_, 'paymentType', PAYMENT_TYPES),
    },
    {
      name: 'partnerType',
      label: _('account_backend.field.partnerType'),
      type: 'select',
      options: optionsOf(_, 'partnerType', PARTNER_TYPES),
    },
    {
      name: 'partnerId',
      label: _('account_backend.field.partnerId'),
      type: 'select',
      options: choices(partners, true),
      control: await partnerRelationControl(ctx, url, req, _, {
        id: 'payment-partner',
        partners: partners as Array<{ id: string; name: string; ref?: string | null }>,
        fieldLabel: _('account_backend.field.partnerId'),
        title: _('account_backend.relation.partners'),
        allowEmpty: true,
        value: values.partnerId,
      }),
    },
    {
      name: 'journalId',
      label: _('account_backend.field.journalId'),
      type: 'select',
      options: choices(liquidityJournals),
      required: true,
    },
    {
      name: 'destinationAccountId',
      label: _('account_backend.field.destinationAccountId'),
      type: 'select',
      options: accountChoices(_, destinationAccounts),
      required: true,
      help: _('account_backend.field.destinationAccountIdHint'),
      control: await accountRelationControl(ctx, url, req, _, {
        id: 'payment-destination-account',
        name: 'destinationAccountId',
        label: _('account_backend.field.destinationAccountId'),
        value: values.destinationAccountId,
        accounts: accountOptions(destinationAccounts),
        accountTypes: CONTROL_TYPES,
        required: true,
      }),
    },
    {
      name: 'amount',
      label: _('account_backend.field.paymentAmount'),
      type: 'decimal',
      numberLocale: 'inherit',
      value: 0,
      required: true,
    },
    { name: 'date', label: _('account_backend.field.date'), type: 'date' },
    { name: 'memo', label: _('account_backend.field.memo') },
    { name: 'paymentReference', label: _('account_backend.field.paymentReference') },
    {
      name: 'reconcileLineId',
      label: _('account_backend.field.reconcileLineId'),
      type: 'select',
      options: [
        { value: '', label: '—' },
        ...reconciliationItems.map((line) => ({
          value: String(line.id),
          label:
            line.accountId == null
              ? String((line.move as AnyRow | undefined)?.name ?? line.moveId ?? line.id)
              : `${String((line.move as AnyRow | undefined)?.name ?? line.moveId)} · ${accountLabel(_, data.accounts, line.accountId)} · ${formatMoney(_, line.amountResidual, (line.move as AnyRow | undefined)?.currency)}`,
        })),
      ],
    },
  ]
  return restore(fields, rejected)
}

const submitPayment = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
): Promise<{ location: string } | { rejected: Rejection } | { invalid: string }> => {
  const form = await readForm(req)
  // The action marker belongs to the new form. Missing remains the legacy
  // collection POST; a named foreign action must never register money.
  if (form.action && form.action !== 'register') return { invalid: 'invalid payment action' }
  const id = form.id || randomUUID()
  const result = await ctx.call(
    'account.registerPayment',
    {
      id,
      name: form.name ?? '',
      paymentType: form.paymentType ?? 'inbound',
      partnerType: form.partnerType ?? 'customer',
      ...optional(form, 'partnerId'),
      journalId: form.journalId ?? '',
      destinationAccountId: form.destinationAccountId ?? '',
      amount: form.amount || '0',
      ...optional(form, 'date'),
      ...(form.date ? { accountingDate: form.date, documentDate: form.date } : {}),
      ...optional(form, 'memo'),
      ...optional(form, 'paymentReference'),
      ...optional(form, 'reconcileLineId'),
    },
    url,
    req,
  )
  if (succeeded(result)) return { location: paths.returnTo(url) }
  return {
    rejected: rejection(result, ctx.translate(ctx.localeOf(url, req)), { ...form, id }),
  }
}

const entries = documentCreateRoutes(paymentList, {
  submit: submitPayment,
  page: async (ctx, url, req, rejected) => {
    const [data, openItems] = await Promise.all([
      common(ctx, url, req),
      ctx.call('account.listOpenItems', { limit: PAYMENT_PICKER_LIMIT }, url, req) as Promise<AnyRow[]>,
    ])
    return {
      title: 'account_backend.payment.create.title',
      view: paymentFormView,
      fields: (_) => paymentFields(ctx, url, req, _, data, openItems, rejected),
    }
  },
})

export const routes = {
  '/admin/accounting/payments': entries.list,
  '/admin/accounting/payments/new': entries.create,
}
