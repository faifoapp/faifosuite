import type { Translator } from '@faifoapp/ketjs'
import { Stack, Surface } from 'faifo-design'
import type { ManufacturingConsumptionRow, ManufacturingFloorOptions } from '../types.ts'
import type { OrderForms } from './forms.tsx'

/** Giving components back to stock and reporting scrap. */
export const floorSection = (
  _: Translator,
  consumption: ManufacturingConsumptionRow[],
  product: ManufacturingFloorOptions['product'],
  action: string,
  { OrderForm }: OrderForms,
) => (
  <Surface
    title={_('manufacturing_backend.floor.title')}
    body={
      <Stack
        divided
        items={[
          consumption.some((entry) => Number(entry.consumed) > 0) ? (
            <OrderForm
              columns={3}
              id="manufacturing-order-return"
              action={action}
              hidden={{ action: 'return' }}
              fields={[
                {
                  name: 'productId',
                  label: _('manufacturing_backend.field.component'),
                  type: 'select',
                  required: true,
                  options: consumption
                    .filter((entry) => Number(entry.consumed) > 0)
                    .map((entry) => ({
                      value: entry.productId,
                      label: `${entry.product} · ${_('manufacturing_backend.floor.inUse', {
                        consumed: entry.consumed,
                        unit: entry.unit,
                      })}`,
                    })),
                  span: 'half',
                },
                {
                  name: 'quantity',
                  label: _('manufacturing_backend.floor.returnQuantity'),
                  type: 'decimal',
                  required: true,
                  span: 'half',
                },
              ]}
              submit={_('manufacturing_backend.floor.return')}
              submitVariant="secondary"
            />
          ) : null,
          <OrderForm
            columns={3}
            id="manufacturing-order-scrap"
            action={action}
            hidden={{ action: 'scrap' }}
            fields={[
              {
                name: 'productId',
                label: _('manufacturing_backend.floor.scrapProduct'),
                type: 'select',
                required: true,
                options: [
                  { value: product.id, label: product.name },
                  ...consumption.map((entry) => ({ value: entry.productId, label: entry.product })),
                ],
                span: 'half',
              },
              {
                name: 'quantity',
                label: _('manufacturing_backend.floor.scrapQuantity'),
                type: 'decimal',
                required: true,
                span: 'half',
              },
              {
                name: 'reason',
                label: _('manufacturing_backend.floor.reason'),
                type: 'textarea',
                span: 'full',
                required: true,
              },
            ]}
            submit={_('manufacturing_backend.floor.scrap')}
            submitVariant="secondary"
          />,
        ].filter((item) => item !== null)}
      />
    }
  />
)
