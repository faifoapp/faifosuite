import type { Translator } from '@faifoapp/ketjs'
import { Surface } from 'faifo-design'
import type { OrderForms } from './forms.tsx'

/** Cancelling asks why. */
export const cancelSection = (_: Translator, action: string, { OrderForm }: OrderForms) => (
  <Surface
    title={_('manufacturing_backend.orders.cancelTitle')}
    body={
      <OrderForm
        columns={3}
        id="manufacturing-order-cancel"
        action={action}
        hidden={{ action: 'cancel' }}
        fields={[
          {
            name: 'reason',
            label: _('manufacturing_backend.field.cancelReason'),
            type: 'textarea',
            span: 'full',
            required: true,
          },
        ]}
        submit={_('manufacturing_backend.action.cancelOrder')}
        submitVariant="destructive"
      />
    }
  />
)
