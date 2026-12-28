import {
  purchaseApprovalForm,
  purchaseConfigurationInput,
  purchaseReceiptForm,
  purchaseToleranceForm,
} from '../../../purchase/configuration-form.ts'
import { createRecordPageRuntime } from '../../../../ui/client/record-page-runtime.ts'
import { ActionGroup, AppSwitcherHelp, Button, Stack, Surface } from 'faifo-design'
import type { FieldProps } from 'faifo-design'
import { createRecordPage, type RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import { RecordCloseTrigger, RecordFieldForm } from '../../../../ui/client/record-form.tsx'
import { plainDecimal } from '../../../../ui/number-format.ts'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import { PurchaseConfigurationHelp } from './components/help.tsx'

type Data = {
  record: {
    revision: number
    approvalAmount: string | null
    finalApprovalAmount: string | null
    priceTolerance?: string | null
    overReceiptPercent?: string | null
  }
  save: boolean
  lang: 'vi' | 'en'
}
type Context = Parameters<NonNullable<RecordDefinition<Data>['body']>>[0]
const t = (c: Context, key: string) => c.t(`purchase_backend.configuration.${key}`)
const amount = (
  c: Context,
  name: 'approvalAmount' | 'finalApprovalAmount' | 'priceTolerance' | 'overReceiptPercent',
  label: string,
): FieldProps => ({
  id: `purchase-configuration-${name}`,
  name,
  type: 'decimal',
  inputMode: 'decimal',
  numberLocale: c.data.lang,
  align: 'end',
  width: 'sm',
  label: t(c, label),
  help: t(c, `${label}Hint`),
  value: c.draft(name, plainDecimal(c.data.record[name])),
  error: c.fieldError(name),
  disabled: c.busy || !c.data.save,
})
const saveButton = (c: Context) =>
  c.data.save
    ? [<Button type="submit" label={c.t('recordModal.save')} variant="primary" disabled={c.busy} />]
    : []
const lang = () => (typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi')

export const purchaseConfigurationDefinition: RecordDefinition<Data> = {
  kind: 'purchase.configuration',
  size: 'large',
  pageRuntime: () => createRecordPageRuntime({ kind: 'purchase.configuration' }),
  labels: () => USER_RECORD_LABELS[lang()],
  context: {
    route: () => `/admin/purchase/configuration/context?lang=${lang()}`,
    query: ['company', 'branch'],
  },
  title: (c) => c.t('purchase_backend.configuration.title'),
  pageActions: (c) => (
    <ActionGroup
      actions={[
        <PurchaseConfigurationHelp lang={c.data.lang} />,
        <AppSwitcherHelp label={HELP[c.data.lang].trigger} />,
        <RecordCloseTrigger>
          <Button label={c.t('recordModal.close')} variant="secondary" />
        </RecordCloseTrigger>,
      ]}
    />
  ),
  body: (c) => (
    <Stack
      items={[
        <Surface
          title={t(c, 'approval')}
          body={
            <RecordFieldForm
              id="purchase-configuration-approval"
              kind={c.kind}
              command="save"
              columns={2}
              fields={[
                amount(c, 'approvalAmount', 'approvalAmount'),
                {
                  ...amount(c, 'finalApprovalAmount', 'finalApprovalAmount'),
                  error: c.fieldError('finalApprovalAmount') ?? c.fieldError('expectedRevision'),
                },
              ]}
              actions={saveButton(c)}
            />
          }
        />,
        <Surface
          title={t(c, 'matching')}
          body={
            <RecordFieldForm
              id="purchase-configuration-matching"
              kind={c.kind}
              command="saveTolerance"
              fields={[
                {
                  ...amount(c, 'priceTolerance', 'priceTolerance'),
                  error: c.fieldError('priceTolerance') ?? c.fieldError('expectedRevision'),
                },
              ]}
              actions={saveButton(c)}
            />
          }
        />,
        <Surface
          title={t(c, 'receipt')}
          body={
            <RecordFieldForm
              id="purchase-configuration-receipt"
              kind={c.kind}
              command="saveReceiptTolerance"
              fields={[amount(c, 'overReceiptPercent', 'overReceiptPercent')]}
              actions={saveButton(c)}
            />
          }
        />,
      ]}
    />
  ),
  commands: {
    save: {
      fn: 'purchase.saveConfiguration',
      form: purchaseApprovalForm,
      input: (form, c) =>
        purchaseConfigurationInput(purchaseApprovalForm, (name) =>
          name === 'expectedRevision' ? c.data.record.revision : form.get(name),
        ),
      available: (c) => c.data.save,
      clearRecordDrafts: ['approvalAmount', 'finalApprovalAmount'],
      refreshOnRefusal: true,
      after: 'refresh',
    },
    // Only the tolerance, so saving it never clears a threshold typed in the other form.
    saveTolerance: {
      fn: 'purchase.saveConfiguration',
      form: purchaseToleranceForm,
      input: (form, c) =>
        purchaseConfigurationInput(purchaseToleranceForm, (name) =>
          name === 'expectedRevision' ? c.data.record.revision : form.get(name),
        ),
      available: (c) => c.data.save,
      clearRecordDrafts: ['priceTolerance'],
      refreshOnRefusal: true,
      after: 'refresh',
    },
    saveReceiptTolerance: {
      fn: 'purchase.saveReceiptTolerance',
      form: purchaseReceiptForm,
      input: (form) => ({ overReceiptPercent: String(form.get('overReceiptPercent') ?? '') }),
      available: (c) => c.data.save,
      clearRecordDrafts: ['overReceiptPercent'],
      refreshOnRefusal: true,
      after: 'refresh',
    },
  },
}
export const purchaseConfigurationPage = createRecordPage(purchaseConfigurationDefinition, {
  path: () => '/admin/purchase/configuration',
})
