import { ActionGroup, AppSwitcherHelp, Badge, Button, Notice, Stack, Surface } from 'faifo-design'
import { createRecordPage } from '../../../../ui/client/record-runtime.tsx'
import type { RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import {
  RecordActionForm,
  RecordCloseTrigger,
  RecordDialogTrigger,
  RecordFieldForm,
} from '../../../../ui/client/record-form.tsx'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import { ExpenseHelp } from '../help.tsx'
import type { Context, Data } from './shared.ts'
import { language, t, can, editable, choice, field } from './shared.ts'
import { aside } from './components/aside.tsx'
import { createsCategory, grid, spendFields, paymentFields, stateSelect } from './components/fields.tsx'
import { summary } from './components/summary.tsx'
import { reasonDialog } from './components/reason-dialog.tsx'

const formId = 'expense-form'
const TONES: Record<string, 'neutral' | 'info' | 'warning' | 'positive' | 'danger'> = {
  submitted: 'warning',
  approved: 'info',
  posted: 'positive',
  refused: 'danger',
}

const draftInput = (form: FormData, c: Context) => {
  const value = (name: string) => {
    const raw = form.get(name)
    return raw == null || raw === '' ? null : String(raw)
  }
  const source = value('source') ?? 'fund'
  const document = value('document') ?? 'paper'
  return {
    id: c.creating ? c.data.draftId : c.id,
    expectedRevision: Number(c.data.record.revision ?? 0),
    date: value('date') ?? '',
    branchId: value('branchId') ?? '',
    categoryId: value('categoryId') ?? '',
    ref: value('ref') ?? '',
    amount: value('amount') ?? '',
    taxId: document === 'einvoice' || document === 'paper' ? value('taxId') : null,
    source,
    bankAccountId: source === 'bank' ? value('bankAccountId') : null,
    employeePartnerId: source === 'employee' || source === 'advance' ? value('employeePartnerId') : null,
    document,
    invoiceNumber: document === 'einvoice' || document === 'paper' ? value('invoiceNumber') : null,
    noInvoice: document === 'none' ? value('noInvoice') : null,
    sellerName: value('sellerName'),
    sellerIdNumber: value('sellerIdNumber'),
    sellerAddress: value('sellerAddress'),
    sellerTaxCode: value('sellerTaxCode'),
    note: value('note'),
  }
}
const decision = (_form: FormData, c: Context) => ({
  id: c.id,
  expectedRevision: Number(c.data.record.revision),
})

export const expenseDefinition: RecordDefinition<Data> = {
  kind: 'expense.expense',
  size: 'large',
  labels: () => USER_RECORD_LABELS[language()],
  observeDrafts: ['source', 'document', 'noInvoice'],
  context: {
    route: (id, creating) =>
      `/admin/sales/expenses/${creating ? 'new' : encodeURIComponent(id)}/context?lang=${language()}`,
    query: ['company', 'branch'],
  },
  title: (c) => (c.creating ? t(c, 'newExpense') : String(c.data.record.name)),
  status: (c) =>
    c.creating ? null : (
      <Badge
        label={t(c, `state_${String(c.data.record.state)}`)}
        tone={TONES[String(c.data.record.state)] ?? 'neutral'}
      />
    ),
  pageAside: (c) => (c.creating ? undefined : aside(c)),
  pageAsideLabel: (c) => t(c, 'posting'),
  pageAsideWhenStacked: 'after',
  pageActions: (c) => (
    <ActionGroup
      actions={[
        ...(can(c, 'cancelExpense')
          ? [
              <RecordDialogTrigger dialog="cancelExpense">
                <Button label={t(c, 'cancelExpense')} disabled={c.busy} />
              </RecordDialogTrigger>,
            ]
          : []),
        ...(can(c, 'refuseExpense')
          ? [
              <RecordDialogTrigger dialog="refuseExpense">
                <Button label={t(c, 'refuseExpense')} disabled={c.busy} />
              </RecordDialogTrigger>,
            ]
          : []),
        ...(can(c, 'resolveDocument')
          ? [
              <RecordDialogTrigger dialog="resolveDocument">
                <Button label={t(c, 'resolveDocument')} variant="primary" disabled={c.busy} />
              </RecordDialogTrigger>,
            ]
          : []),
        ...(can(c, 'approveExpense')
          ? [
              <RecordActionForm kind={c.kind} command="approveExpense">
                <Button type="submit" label={t(c, 'approveExpense')} variant="primary" disabled={c.busy} />
              </RecordActionForm>,
            ]
          : []),
        ...(can(c, 'postExpense')
          ? [
              <RecordActionForm kind={c.kind} command="postExpense">
                <Button
                  type="submit"
                  label={t(c, 'postExpense')}
                  variant="primary"
                  disabled={c.busy || !c.data.configured}
                />
              </RecordActionForm>,
            ]
          : []),
        <ExpenseHelp lang={c.data.lang} />,
        <AppSwitcherHelp label={HELP[c.data.lang].trigger} />,
        <RecordCloseTrigger>
          <Button label={c.t('recordModal.close')} />
        </RecordCloseTrigger>,
        ...(editable(c)
          ? [
              <Button
                type="submit"
                form={formId}
                name="__command"
                value="saveExpense"
                label={t(c, 'saveExpense')}
                disabled={c.busy}
              />,
              <Button
                type="submit"
                form={formId}
                name="__command"
                value="submitExpense"
                label={t(c, 'submitExpense')}
                variant="primary"
                disabled={c.busy}
              />,
            ]
          : []),
      ]}
    />
  ),
  body: (c) =>
    editable(c) ? (
      <Stack
        items={[
          // Whoever may create a category does it in the field; anyone else is told who can.
          c.data.choices.categories.length || createsCategory(c) ? null : (
            <Notice tone="warning" title={t(c, 'noCategories')} message="" />
          ),
          c.data.record.reason ? (
            <Notice tone="danger" title={t(c, 'reason')} message={String(c.data.record.reason)} />
          ) : null,
          <RecordFieldForm
            id={formId}
            kind={c.kind}
            command="saveExpense"
            fields={[]}
            body={
              <Stack
                items={[
                  <Surface title={t(c, 'details')} body={grid(spendFields(c))} />,
                  <Surface title={t(c, 'payment')} body={grid(paymentFields(c))} />,
                ]}
              />
            }
          />,
        ]}
      />
    ) : (
      <Stack
        items={[
          // Only a spend still on its way can be acted on; a finished one is read by everyone.
          c.data.commands.length ||
          !['draft', 'submitted', 'approved'].includes(String(c.data.record.state)) ? null : (
            <Notice tone="info" title={t(c, 'readOnly')} message="" />
          ),
          summary(c),
        ]}
      />
    ),
  dialogs: {
    refuseExpense: reasonDialog('refuseExpense', 'refuseConfirm'),
    cancelExpense: reasonDialog('cancelExpense', 'cancelConfirm'),
    resolveDocument: {
      title: (c) => t(c, 'resolveDocument'),
      size: 'small',
      view: (c) => {
        const document =
          choice(c, 'document') === 'awaiting' ? 'einvoice' : choice(c, 'document') || 'einvoice'
        return (
          <RecordFieldForm
            kind={c.kind}
            command="resolveDocument"
            columns={1}
            fields={[
              stateSelect(c, 'document', ['einvoice', 'paper', 'none'], 'document'),
              ...(document === 'none'
                ? [stateSelect(c, 'noInvoice', ['list02', 'nonDeductible'], 'noInvoice')]
                : [field(c, 'invoiceNumber', { required: true, maxLength: 40 })]),
              ...(document === 'none'
                ? [field(c, 'sellerName', { maxLength: 120 }), field(c, 'sellerIdNumber', { maxLength: 20 })]
                : []),
            ]}
            actions={[
              <Button type="submit" label={t(c, 'resolveDocument')} variant="primary" disabled={c.busy} />,
            ]}
          />
        )
      },
    },
  },
  commands: {
    saveExpense: {
      fn: 'expense.saveExpense',
      input: draftInput,
      refreshOnRefusal: true,
      after: 'open',
    },
    submitExpense: {
      fn: 'expense.submitExpense',
      input: draftInput,
      refreshOnRefusal: true,
      after: 'open',
    },
    approveExpense: {
      fn: 'expense.approveExpense',
      input: decision,
      refreshOnRefusal: true,
      after: 'reload',
    },
    postExpense: {
      fn: 'expense.postExpense',
      input: decision,
      confirm: (c) => t(c, 'postConfirm'),
      refreshOnRefusal: true,
      after: 'reload',
    },
    refuseExpense: {
      fn: 'expense.refuseExpense',
      input: (form, c) => ({ ...decision(form, c), reason: String(form.get('reason') ?? '') }),
      after: 'reload',
    },
    cancelExpense: {
      fn: 'expense.cancelExpense',
      input: (form, c) => ({ ...decision(form, c), reason: String(form.get('reason') ?? '') }),
      after: 'reload',
    },
    resolveDocument: {
      fn: 'expense.resolveDocument',
      input: (form, c) => ({
        ...decision(form, c),
        document: String(form.get('document') ?? ''),
        invoiceNumber: form.get('invoiceNumber') ? String(form.get('invoiceNumber')) : null,
        noInvoice: form.get('noInvoice') ? String(form.get('noInvoice')) : null,
        sellerName: form.get('sellerName') ? String(form.get('sellerName')) : null,
        sellerIdNumber: form.get('sellerIdNumber') ? String(form.get('sellerIdNumber')) : null,
      }),
      after: 'reload',
    },
  },
}

export const expensePage = createRecordPage(expenseDefinition, {
  path: (id) => `/admin/sales/expenses/${encodeURIComponent(id)}`,
})
