import { Button, DescriptionList, RecordActions, Stack, Text } from 'faifo-design'
import { PoliteStatus } from '../../../../../ui/client/island-markup.tsx'
import { createRecordModal } from '../../../../../ui/client/record-runtime.tsx'
import type { RecordContext, RecordDefinition } from '../../../../../ui/client/record-runtime.tsx'
import {
  RecordCloseTrigger,
  RecordFieldForm,
  RecordNavigationLink,
  recordStateSelectControl,
} from '../../../../../ui/client/record-form.tsx'
import { JOURNAL_KIND } from '../../../../account_backend/screens/journals/paths.ts'
import { recordModalHref } from '../../../../../ui/record-islands.tsx'
import { USER_RECORD_LABELS } from '../../../../user/modal-labels.ts'
import { PAYMENT_METHOD_KIND, PAYMENT_METHOD_PATH } from '../paths.ts'
import { paymentMethodForm } from '../form.ts'
import { paymentMethodRecordLabels } from '../words.ts'
import type { PaymentMethodModalData } from '../types.ts'

type Context = RecordContext<PaymentMethodModalData>
const lang = () => (typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi')
const t = (c: Context, key: string, params?: Record<string, unknown>) =>
  c.t(`sale_backend.paymentMethod.${key}`, params)
const formId = 'sale-payment-method-form'

export const salePaymentMethodModalDefinition: RecordDefinition<PaymentMethodModalData> = {
  kind: PAYMENT_METHOD_KIND,
  size: 'small',
  labels: () => ({ ...USER_RECORD_LABELS[lang()], ...paymentMethodRecordLabels[lang()] }),
  context: {
    route: (id) => `${PAYMENT_METHOD_PATH}/${encodeURIComponent(id)}/context?lang=${lang()}`,
    query: ['company', 'branch'],
  },
  title: (c) => t(c, 'editTitle', { method: t(c, `method.${c.data.record.method}`) }),
  body: (c) => {
    const journalId = c.state('journalId', c.data.record.journalId)
    const journal = c.data.choices.journals.find((row) => row.id === journalId)
    const journalsHref = c.data.journalsHref
    return (
      <Stack
        items={[
          <RecordFieldForm
            kind={c.kind}
            id={formId}
            command="save"
            noValidate
            columns={1}
            dirty={journalId !== c.data.record.journalId}
            fields={[
              {
                id: `${formId}-journal`,
                name: 'journalId',
                label: t(c, 'journal'),
                required: true,
                help: t(c, 'journalHelp'),
                error: c.fieldError('journalId'),
                control: recordStateSelectControl({
                  id: `${formId}-journal`,
                  name: 'journalId',
                  state: 'journalId',
                  value: journalId,
                  options: [
                    { value: '', label: t(c, 'chooseJournal') },
                    ...c.data.choices.journals.map((row) => ({ value: row.id, label: row.label })),
                  ],
                  disabled: c.busy,
                }),
              },
            ]}
          />,
          // The account is the journal's, so it reads as a fact beside why, never as a field. Its
          // line is a live region: a screen reader hears the account that replaces it.
          <DescriptionList
            items={[
              {
                id: 'account',
                label: t(c, 'account'),
                value: (
                  <PoliteStatus>{journal ? journal.accountName || '—' : t(c, 'accountPending')}</PoliteStatus>
                ),
              },
            ]}
          />,
          <Text as="p" tone="muted">
            {t(c, 'accountHelp')}
          </Text>,
          journal && journalsHref ? (
            <RecordNavigationLink
              inline
              label={t(c, 'changeAtJournal')}
              href={recordModalHref(journalsHref, { kind: JOURNAL_KIND, id: journal.id })}
            />
          ) : null,
        ]}
      />
    )
  },
  actions: (c) => (
    <RecordActions
      actions={[
        <RecordCloseTrigger>
          <Button label={t(c, 'cancel')} variant="secondary" />
        </RecordCloseTrigger>,
        <Button type="submit" form={formId} label={t(c, 'save')} variant="primary" loading={c.busy} />,
      ]}
    />
  ),
  commands: {
    save: {
      form: paymentMethodForm,
      fn: 'sale.savePaymentMethod',
      input: (form, c) => ({
        method: c.data.record.method,
        journalId: String(form.get('journalId') ?? ''),
        ...(c.data.record.revisionId ? { expectedRevisionId: c.data.record.revisionId } : {}),
      }),
      after: 'close',
    },
  },
}
export const salePaymentMethodModal = createRecordModal(salePaymentMethodModalDefinition)
