import type { Translator } from '@faifoapp/ketjs'
import { html, trustedMarkup } from '@faifoapp/ketjs-view'
import { Notice, Stack, Surface } from 'faifo-design'
import { RecordForm, RecordScreen } from '../../../../ui/page-kit.ts'
import type { Frame } from '../../../../ui/page-kit.ts'
import { DeliveryHelp } from '../delivery/components/help.tsx'
import { guideLang } from '../page-view.tsx'

export type HandoverPageData = {
  /** This page's own address: it names the parcels being handed over. */
  action: string
  cancelHref: string
  planned: string
  values: { receiptId: string; handedBy: string; amount: string; reason: string }
  /** The markup of the grid that takes the cash received for each parcel. */
  allocations: string
  errors: string[]
  fieldErrors?: Record<string, string>
}

/** #2338: parcels handed to the carrier, with the cash its driver advances for them. */
export const handoverPageView = (_: Translator, frame: Frame, data: HandoverPageData) => {
  const label = (key: string) => _(`stock_backend.handover.${key}`)
  return (
    <RecordScreen
      width="wide"
      translator={_}
      frame={frame}
      title={label('title')}
      body={
        <Stack
          items={[
            <Notice
              tone="info"
              title={label('title')}
              message={`${label('help')} ${label('planned')}: ${data.planned}`}
            />,
            <DeliveryHelp lang={guideLang(_)} screen="shipments" />,
            <Surface
              body={
                <RecordForm
                  id="shipment-handover"
                  action={data.action}
                  inPlace={{ unknownResult: label('unknownResult') }}
                  fields={[
                    {
                      name: 'handedBy',
                      label: label('handedBy'),
                      required: true,
                      value: data.values.handedBy,
                      error: data.fieldErrors?.handedBy ?? null,
                    },
                    {
                      name: 'amount',
                      label: label('amount'),
                      required: true,
                      value: data.values.amount,
                      error: data.fieldErrors?.amount ?? null,
                    },
                    {
                      name: 'reason',
                      label: label('reason'),
                      type: 'textarea',
                      value: data.values.reason,
                    },
                    {
                      name: 'allocations',
                      label: label('allocations'),
                      span: 'full',
                      control: html`${trustedMarkup(data.allocations)}`,
                    },
                  ]}
                  hidden={{ receiptId: data.values.receiptId }}
                  errors={data.errors}
                  submit={label('confirm')}
                  submitVariant="primary"
                  cancelHref={data.cancelHref}
                  cancelLabel={label('back')}
                />
              }
            />,
          ]}
        />
      }
    />
  )
}
