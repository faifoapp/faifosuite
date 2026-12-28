import type { Translator } from '@faifoapp/ketjs'
import { Surface } from 'faifo-design'
import { notice as Notice } from '../../../../../ui/state.tsx'
import { stack } from '../../../../../ui/surfaces.tsx'
import type { ManufacturingFloorOptions, ManufacturingOrderOutput } from '../types.ts'
import type { OrderForms } from './forms.tsx'

/** What is made so far, the form that books more and the one that closes the order. */
export const outputSection = (
  _: Translator,
  {
    output,
    produced,
    planned,
    weigh,
    action,
  }: {
    output: ManufacturingOrderOutput
    produced: number
    planned: number
    weigh: ManufacturingFloorOptions['weigh'] | undefined
    action: string
  },
  { OrderForm }: OrderForms,
) => (
  <Surface
    title={_('manufacturing_backend.output.title')}
    body={stack([
      <Notice
        tone={produced > 0 ? 'positive' : 'info'}
        title={_('manufacturing_backend.output.made', {
          produced: String(produced),
          planned: String(planned),
          unit: output.unit,
        })}
        message={_('manufacturing_backend.output.hint')}
      />,
      output.record ? (
        <OrderForm
          columns={3}
          id="manufacturing-order-output"
          action={action}
          hidden={{ action: 'output' }}
          fields={[
            {
              name: 'quantity',
              label: _('manufacturing_backend.output.quantity', { unit: output.unit }),
              type: 'decimal',
              required: true,
              span: 'half',
            },
            {
              name: 'lotName',
              label: _('manufacturing_backend.output.lot'),
              help: _('manufacturing_backend.output.lotHelp'),
              span: 'half',
            },
            ...(weigh
              ? [
                  {
                    name: 'weight',
                    label: _('manufacturing_backend.output.weight'),
                    type: 'decimal' as const,
                    required: true,
                    help: _('manufacturing_backend.output.weightHelp', weigh),
                    span: 'half' as const,
                  },
                ]
              : []),
          ]}
          submit={_('manufacturing_backend.output.record')}
          submitVariant="primary"
        />
      ) : null,
      output.close && produced > 0 ? (
        <OrderForm
          columns={3}
          id="manufacturing-order-close"
          action={action}
          hidden={{ action: 'close', ...(produced >= planned ? { rest: 'close' } : {}) }}
          fields={
            produced >= planned
              ? []
              : [
                  {
                    name: 'rest',
                    label: _('manufacturing_backend.output.rest', {
                      rest: String(Math.round((planned - produced) * 1e6) / 1e6),
                      unit: output.unit,
                    }),
                    type: 'radio',
                    required: true,
                    value: 'backorder',
                    options: [
                      { value: 'backorder', label: _('manufacturing_backend.output.backorder') },
                      { value: 'close', label: _('manufacturing_backend.output.closeShort') },
                    ],
                  },
                ]
          }
          submit={_('manufacturing_backend.output.close')}
          submitVariant="secondary"
        />
      ) : null,
    ])}
  />
)
