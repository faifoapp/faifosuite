import { Field, FormGrid } from 'faifo-design'
import type { FieldProps, RelationManager, RelationSelectConfig, RelationSelectLabels } from 'faifo-design'
import { recordIsland } from '../../../../../ui/client/record-runtime.tsx'
import { recordStateSelectControl } from '../../../../../ui/client/record-form.tsx'
import { numberLocale, plainDecimal } from '../../../../../ui/number-format.ts'
import type { Context, Option } from '../shared.ts'
import { field, choice, t, editable } from '../shared.ts'

const select = (c: Context, name: string, options: Option[], props: Partial<FieldProps> = {}): FieldProps =>
  field(c, name, {
    type: 'select',
    options: [{ value: '', label: '—' }, ...options.map((row) => ({ value: row.value, label: row.label }))],
    ...props,
  })
export const stateSelect = (
  c: Context,
  name: string,
  values: readonly string[],
  prefix: string,
): FieldProps =>
  field(c, name, {
    required: true,
    control: recordStateSelectControl({
      id: `expense-${name}`,
      name,
      state: name,
      value: choice(c, name),
      required: true,
      disabled: c.busy,
      invalid: Boolean(c.fieldError(name)),
      describedBy: c.fieldError(name) ? `expense-${name}-error` : null,
      options: values.map((value) => ({ value, label: t(c, `${prefix}_${value}`) })),
    }),
  })

const relationLabels = (c: Context): RelationSelectLabels => ({
  choose: c.t('backend.relation.choose'),
  search: c.t('backend.relation.search'),
  more: c.t('backend.relation.more'),
  noRecords: c.t('backend.relation.noRecords'),
  loading: c.t('backend.relation.loading'),
  loadError: c.t('backend.relation.loadError'),
  dialogTitle: t(c, 'categoryRelation'),
  close: c.t('backend.relation.close'),
  select: c.t('backend.relation.select'),
  create: c.t('backend.relation.create'),
  edit: c.t('backend.relation.edit'),
  save: c.t('backend.relation.save'),
  cancel: c.t('backend.relation.cancel'),
  remove: c.t('backend.relation.remove'),
  confirmRemove: c.t('backend.relation.confirmRemove'),
  retry: c.t('backend.relation.retry'),
  clear: c.t('backend.relation.clear'),
  chosen: c.t('backend.relation.chosen'),
  createTitle: t(c, 'categoryCreateTitle'),
  createNamed: t(c, 'categoryCreateNamed'),
})

/** Whoever may create a category from the picker: no category yet is not a dead end for them. */
export const createsCategory = (c: Context) => c.data.categoryAccess?.create === true && editable(c)

/**
 * The spend's category, as a picker that searches the company's categories by name and, for
 * whoever may configure expenses, offers a typed name as a new category in a small dialog
 * with its expense account; the new category is chosen at once and the record runtime reads
 * the page again keeping what is being typed. `expense.createCategory` checks the caller
 * again, answers a name in use with that category, and refuses any change to one that exists,
 * so the picker sets `editable: false` and offers no Edit command: renames, accounts and
 * archiving stay on the settings screen.
 */
const categoryField = (c: Context): FieldProps => {
  const base = field(c, 'categoryId', { required: true })
  const value = String(base.value ?? '')
  const options = c.data.choices.categories.map((row) => ({
    value: row.value,
    label: row.label,
    ...(row.account ? { description: row.account } : {}),
  }))
  // A spend keeps the category it was saved with, even one archived since.
  if (value && !options.some((row) => row.value === value) && c.data.record.categoryId === value)
    options.push({ value, label: String(c.data.record.category ?? value) })
  const creates = createsCategory(c)
  const manager: RelationManager | undefined = c.data.categoryAccess?.list
    ? {
        listFunction: 'expense.listCategories',
        resolveParam: 'id',
        descriptionField: 'account',
        ...(creates
          ? {
              saveFunction: 'expense.createCategory',
              editable: false,
              saveDefaults: { lang: c.data.lang },
              fields: [
                { name: 'name', label: t(c, 'categoryName'), required: true },
                {
                  name: 'accountId',
                  label: t(c, 'categoryAccount'),
                  type: 'select' as const,
                  required: true,
                  options: (c.data.accounts ?? []).map((row) => ({ value: row.value, label: row.label })),
                },
              ],
            }
          : {}),
      }
    : undefined
  // The help shown under the field is the one the control is described by.
  const help = creates ? t(c, 'categoryCreateHelp') : base.help
  const describedBy =
    [help ? `${base.id}-help` : '', base.error ? `${base.id}-error` : ''].filter(Boolean).join(' ') || null
  const config: RelationSelectConfig = {
    name: 'categoryId',
    ariaLabel: base.label,
    triggerId: base.id,
    invalid: Boolean(base.error),
    describedBy,
    value: value || null,
    required: true,
    disabled: base.disabled === true,
    options,
    labels: relationLabels(c),
    ...(manager ? { manager } : {}),
  }
  return {
    ...base,
    help,
    control: recordIsland('backend.relation-select', { id: base.id, config }),
  }
}

export function spendFields(c: Context): FieldProps[] {
  const document = choice(c, 'document')
  return [
    field(c, 'date', { type: 'date', required: true }),
    select(c, 'branchId', c.data.choices.branches, { required: true }),
    categoryField(c),
    field(c, 'ref', { required: true, maxLength: 200 }),
    field(c, 'amount', {
      type: 'decimal',
      required: true,
      numberLocale: numberLocale(c.data.lang),
      value: plainDecimal(c.draft('amount', String(c.data.record.amount ?? ''))),
    }),
    ...(document === 'einvoice' || document === 'paper'
      ? [
          select(c, 'taxId', c.data.choices.taxes, {
            options: [
              { value: '', label: t(c, 'noTax') },
              ...c.data.choices.taxes.map((row) => ({ value: row.value, label: row.label })),
            ],
          }),
        ]
      : []),
    field(c, 'note', { type: 'textarea', span: 'full', maxLength: 2000 }),
  ]
}

export function paymentFields(c: Context): FieldProps[] {
  const source = choice(c, 'source') || 'fund'
  const document = choice(c, 'document') || 'paper'
  const noInvoice = choice(c, 'noInvoice') || 'list02'
  return [
    stateSelect(c, 'source', ['fund', 'bank', 'employee', 'advance'], 'source'),
    ...(source === 'bank'
      ? [select(c, 'bankAccountId', c.data.choices.bankAccounts, { required: true })]
      : []),
    ...(source === 'employee' || source === 'advance'
      ? [select(c, 'employeePartnerId', c.data.choices.employees, { required: true })]
      : []),
    stateSelect(c, 'document', ['einvoice', 'paper', 'awaiting', 'none'], 'document'),
    ...(document === 'einvoice' || document === 'paper'
      ? [field(c, 'invoiceNumber', { maxLength: 40 })]
      : []),
    ...(document === 'none' ? [stateSelect(c, 'noInvoice', ['list02', 'nonDeductible'], 'noInvoice')] : []),
    field(c, 'sellerName', { maxLength: 120, required: document === 'none' && noInvoice === 'list02' }),
    field(c, 'sellerIdNumber', { maxLength: 20, required: document === 'none' && noInvoice === 'list02' }),
    field(c, 'sellerAddress', { maxLength: 200 }),
    field(c, 'sellerTaxCode', { maxLength: 20 }),
  ]
}

/** One form across two cards: what was spent, then where the money came from and its proof. */
export const grid = (fields: FieldProps[]) => (
  <FormGrid columns={3} items={fields.map((item) => Field({ ...item, layout: item.layout ?? 'inline' }))} />
)
