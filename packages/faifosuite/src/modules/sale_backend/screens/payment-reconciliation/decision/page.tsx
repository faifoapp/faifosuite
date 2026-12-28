import type { Translator } from '@faifoapp/ketjs'
import type { Frame } from '../../../../../ui/page-kit.ts'
import { RecordForm, RecordScreen, Surface } from '../../../../../ui/page-kit.ts'
import { queuePath } from '../paths.ts'
import { labelOf } from '../labels.ts'

export type PaymentDecisionProps = {
  href: string
  action: 'reconcile' | 'reject'
  reason: string
  errors: string[]
  reasonError?: string
}

export function paymentDecisionPage(
  _: Translator,
  frame: Frame,
  { href, action, reason, errors, reasonError }: PaymentDecisionProps,
) {
  const url = new URL(href)
  const label = labelOf(_)
  return (
    <RecordScreen
      translator={_}
      title={label(action)}
      frame={frame}
      body={
        <Surface
          body={
            <RecordForm
              id="sale-payment-decision"
              action={`${url.pathname}${url.search}`}
              submit={label(action)}
              submitVariant="primary"
              inPlace={{ unknownResult: label('unknownResult') }}
              fields={
                action === 'reject'
                  ? [
                      {
                        name: 'reason',
                        label: label('reason'),
                        type: 'textarea',
                        value: reason,
                        required: true,
                        span: 'full',
                        error: reasonError,
                      },
                    ]
                  : []
              }
              errors={errors}
              cancelHref={queuePath(url)}
              cancelLabel={label('close')}
            />
          }
        />
      }
    />
  )
}
