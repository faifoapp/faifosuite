import { type Route, type ServeContext, text } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { choices } from '../../../backend/screen.ts'
import type { PageBlock, PageData, PageField } from '../../components/page-data.ts'
import { accountingPageView } from '../../components/page-view.tsx'
import { accountingClientPage, forbidden, requireFunction } from '../../page.ts'
import { accountOptions, accountRelationConfig } from '../../relation-control.ts'
import {
  accountLabel,
  accountName,
  type AnyRow,
  crossSite,
  initializeBooks,
  rejection,
  type Rejection,
  succeeded,
} from '../../route-kit.ts'

export const DEFAULTS_PATH = '/admin/accounting/defaults'

const ACCOUNT_TYPES = {
  incomeAccountId: ['income', 'income_other'],
  expenseAccountId: ['expense', 'expense_other', 'expense_depreciation', 'expense_direct_cost'],
  receivableAccountId: ['asset_receivable'],
  payableAccountId: ['liability_payable'],
}
type AccountField = keyof typeof ACCOUNT_TYPES
const COMPANY_FIELDS = Object.keys(ACCOUNT_TYPES) as AccountField[]
const CATEGORY_FIELDS: AccountField[] = ['incomeAccountId', 'expenseAccountId']

const filled = (form: Record<string, string>, names: readonly string[]) =>
  Object.fromEntries(names.filter((name) => form[name]).map((name) => [name, form[name]]))

/**
 * Where the answer to "which account" is kept, so a document stops asking. The company's defaults
 * and a product category's own accounts are separate writes, so they are separate forms.
 */
export const routes = {
  [DEFAULTS_PATH]:
    (ctx: ServeContext): Route =>
    async (url, req) => {
      if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
      await requireFunction(ctx, 'account.getDefaults', url, req)
      let rejected: Rejection | undefined
      let rejectedCategory: Rejection | undefined
      if (req.method === 'POST') {
        if (crossSite(req)) return forbidden()
        const form = await readForm(req)
        const category = form.action === 'category'
        const result = category
          ? await ctx.call(
              'account.saveCategoryAccount',
              { categoryId: form.categoryId ?? '', ...filled(form, CATEGORY_FIELDS) },
              url,
              req,
            )
          : await ctx.call(
              'account.saveDefaults',
              {
                // Missing is blank: this form may not save without a choice.
                taxPriceMode: form.taxPriceMode ?? '',
                ...filled(form, COMPANY_FIELDS),
                // A form sends text; the command takes the number, and none when the form had none.
                ...(/^\d+$/.test(form.expectedRevision ?? '')
                  ? { expectedRevision: Number(form.expectedRevision) }
                  : {}),
              },
              url,
              req,
            )
        if (succeeded(result)) return seeOther(inScope(url, DEFAULTS_PATH))
        const failure = rejection(result, ctx.translate(ctx.localeOf(url, req)), form)
        if (category) rejectedCategory = failure
        else rejected = failure
      }
      return accountingClientPage<PageData>(ctx, url, req, {
        title: 'account_backend.defaults.title',
        view: accountingPageView,
        prepare: async (_) => {
          await initializeBooks(ctx, url, req)
          const [accounts, defaults, rows, categories, saves, savesCategory] = (await Promise.all([
            ctx.call('account.listAccounts', {}, url, req),
            ctx.call('account.getDefaults', {}, url, req),
            ctx.call('account.listCategoryAccounts', {}, url, req),
            ctx.call('product.listCategories', {}, url, req),
            ctx.allows('account.saveDefaults', url, req),
            ctx.allows('account.saveCategoryAccount', url, req),
          ])) as [AnyRow[], AnyRow, AnyRow[], AnyRow[], boolean, boolean]
          const word = (key: string) => _(`account_backend.${key}`)
          const accountOf = (id: unknown) => (id ? accountLabel(_, accounts, id) : '—')
          const editId = url.searchParams.get('editCategory') ?? ''
          const editing = editId ? (rows.find((row) => String(row.categoryId) === editId) ?? null) : null
          const categoryHref = (id: unknown) =>
            inScope(url, `${DEFAULTS_PATH}?editCategory=${encodeURIComponent(String(id))}`)
          const picker = (
            name: AccountField,
            held: AnyRow | null,
            refusal: Rejection | undefined,
            hint: boolean,
          ): PageField => {
            const label = word(`field.${name}`)
            const offered = accounts
              .filter((row) => ACCOUNT_TYPES[name].includes(String(row.accountType)))
              .map((row) => ({ ...row, name: accountName(_, row) }))
            return {
              name,
              label,
              help: hint ? word(`field.${name}Hint`) : undefined,
              error: refusal?.fields[name],
              relation: accountRelationConfig(_, {
                name,
                label,
                value: String(refusal ? (refusal.values[name] ?? '') : (held?.[name] ?? '')),
                accounts: accountOptions(offered),
                accountTypes: ACCOUNT_TYPES[name],
                allowEmpty: true,
              }),
            }
          }
          // What the standard fixes is read, not chosen: off the form, beside it with its account.
          const pinned = (defaults.pinned ?? {}) as Record<string, unknown>
          const taxModes = ['excluded', 'included'].map((value) => ({
            value,
            label: word(`taxPriceMode.${value}`),
          }))
          const chosen = String(defaults.chosenTaxPriceMode ?? '')
          const inferred = taxModes.find((mode) => mode.value === defaults.taxPriceMode)?.label
          const free = COMPANY_FIELDS.filter((name) => !(name in pinned))
          const blocks: PageBlock[] = [
            saves
              ? {
                  kind: 'form',
                  title: word('defaults.company.title'),
                  description: word('defaults.company.hint'),
                  // Refused over someone else's edit, the form keeps what was typed and the version it
                  // was opened with: only the new version, loaded, can be saved over.
                  actions: rejected?.fields.expectedRevision
                    ? [{ label: word('action.loadNewVersion'), href: inScope(url, DEFAULTS_PATH) }]
                    : undefined,
                  form: {
                    id: 'account-defaults-form',
                    action: inScope(url, DEFAULTS_PATH),
                    method: 'post',
                    submit: word('action.save'),
                    guard: true,
                    hidden: {
                      expectedRevision: rejected?.values.expectedRevision ?? String(defaults.revision ?? 0),
                    },
                    errors: rejected?.messages,
                    fields: [
                      {
                        name: 'taxPriceMode',
                        label: word('field.taxPriceMode'),
                        type: 'select',
                        required: true,
                        value: String(rejected?.values.taxPriceMode ?? chosen),
                        error: rejected?.fields.taxPriceMode,
                        options: [{ value: '', label: word('taxPriceMode.choose') }, ...taxModes],
                        help: word('taxPriceMode.help'),
                      },
                      ...free.map((name) => picker(name, defaults, rejected, true)),
                    ],
                  },
                }
              : {
                  kind: 'details',
                  title: word('defaults.company.title'),
                  description: word('defaults.company.hint'),
                  items: [
                    {
                      id: 'taxPriceMode',
                      label: word('field.taxPriceMode'),
                      value:
                        taxModes.find((mode) => mode.value === chosen)?.label ?? word('taxPriceMode.unset'),
                    },
                    ...free.map((name) => ({
                      id: name,
                      label: word(`field.${name}`),
                      value: accountOf(defaults[name]),
                    })),
                  ],
                },
          ]
          if (!chosen)
            blocks.unshift({
              kind: 'notice',
              tone: 'warning',
              title: word('taxPriceMode.unsetTitle'),
              message: inferred
                ? _('account_backend.taxPriceMode.unsetInferred', { mode: inferred })
                : word('taxPriceMode.unsetMixed'),
            })
          const fixed = COMPANY_FIELDS.filter((name) => name in pinned)
          if (fixed.length)
            blocks.push({
              kind: 'details',
              title: word('defaults.pinned.title'),
              description: word('defaults.pinned.hint'),
              items: fixed.map((name) => ({
                id: name,
                label: word(`field.${name}`),
                value: accountOf(pinned[name]),
              })),
            })
          if (savesCategory && categories.length)
            blocks.push({
              kind: 'form',
              title: word(editing ? 'defaults.category.edit.title' : 'defaults.category.title'),
              description: word('defaults.category.hint'),
              actions: editing
                ? [{ label: word('action.cancelEdit'), href: inScope(url, DEFAULTS_PATH) }]
                : undefined,
              form: {
                id: 'account-category-form',
                action: editing ? categoryHref(editId) : inScope(url, DEFAULTS_PATH),
                method: 'post',
                submit: word(editing ? 'action.save' : 'action.create'),
                submitVariant: 'secondary',
                hidden: { action: 'category' },
                errors: rejectedCategory?.messages,
                fields: [
                  {
                    name: 'categoryId',
                    label: word('field.categoryId'),
                    type: 'select',
                    required: true,
                    value: String(rejectedCategory?.values.categoryId ?? editing?.categoryId ?? ''),
                    options: choices(categories),
                    error: rejectedCategory?.fields.categoryId,
                  },
                  ...CATEGORY_FIELDS.map((name) => picker(name, editing, rejectedCategory, false)),
                ],
              },
            })
          blocks.push({
            kind: 'table',
            id: 'account-category-defaults',
            title: word('defaults.categories.title'),
            description: word('defaults.categories.hint'),
            columns: [
              { key: 'category', label: word('field.categoryId'), priority: 'primary', wide: true },
              { key: 'income', label: word('field.incomeAccountId') },
              { key: 'expense', label: word('field.expenseAccountId') },
            ],
            rows: rows.map((row) => ({
              id: String(row.id),
              href: savesCategory ? categoryHref(row.categoryId) : undefined,
              cells: {
                category: String(row.categoryName ?? row.categoryId),
                income: accountOf(row.incomeAccountId),
                expense: accountOf(row.expenseAccountId),
              },
            })),
            empty: {
              title: word('defaults.categories.empty'),
              message: word('defaults.categories.emptyHint'),
            },
          })
          return {
            title: word('defaults.title'),
            blocks,
            footer: `${word('defaults.summary.categories')}: ${rows.length}`,
          }
        },
      })
    },
}
