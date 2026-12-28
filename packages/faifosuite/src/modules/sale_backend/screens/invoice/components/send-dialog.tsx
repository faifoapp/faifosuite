import type { Translator } from '@faifoapp/ketjs'
import { ConfirmDialog, Text } from 'faifo-design'
import { RecordForm } from '../../../../../ui/page-kit.ts'
import type { CustomerInvoice } from '../../../../sale/invoice/invoice-read.ts'
import { labelFor } from '../labels.ts'

export function sendDialog(
  _: Translator,
  invoice: CustomerInvoice,
  action: string,
  close: string,
  error?: string,
) {
  const label = labelFor(_)
  const id = 'sale-invoice-send-form'
  return ConfirmDialog({
    id: 'sale-invoice-send',
    title: label('send'),
    message: label('sendPrompt'),
    closeHref: close,
    closeLabel: label('close'),
    confirmLabel: label('send'),
    confirmForm: id,
    confirmDisabled: !invoice.buyer.email,
    details: (
      <>
        <Text>{invoice.buyer.email || label('sendEmailMissing')}</Text>
        <RecordForm
          id={id}
          action={action}
          submit={label('send')}
          submitVariant="primary"
          submitPlacement="external"
          inPlace={{ unknownResult: label('unknownResult') }}
          errors={error ? [error] : []}
          errorTitle={label('commandFailed')}
          hidden={{ invoiceRevision: String(invoice.revision) }}
          fields={[]}
        />
      </>
    ),
  })
}
