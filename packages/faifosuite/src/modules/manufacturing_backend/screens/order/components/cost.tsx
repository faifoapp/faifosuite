import type { Translator } from '@faifoapp/ketjs'
import { DescriptionList, Surface } from 'faifo-design'
import { formatMoney } from '../../../../../ui/money-format.ts'
import type { ManufacturingOrderCost } from '../types.ts'

/** What a unit of the order costs, expected and once closed. */
export const costSection = (_: Translator, cost: ManufacturingOrderCost, unit: string) => (
  <Surface
    title={_('manufacturing_backend.cost.title')}
    body={
      <DescriptionList
        label={_('manufacturing_backend.cost.title')}
        columns="auto"
        items={[
          {
            id: 'provisional',
            label: _('manufacturing_backend.cost.provisional', { unit: unit }),
            value: formatMoney(_, cost.provisional, cost.currency),
          },
          {
            id: 'issued',
            label: _('manufacturing_backend.cost.issued'),
            value: formatMoney(_, cost.issued, cost.currency),
          },
          ...(
            [
              ['labour', cost.labour],
              ['varianceHeld', cost.varianceHeld],
              ['varianceSold', cost.varianceSold],
            ] as const
          )
            .filter(([, value]) => value != null)
            .map(([key, value]) => ({
              id: key,
              label: _(`manufacturing_backend.cost.${key}`),
              value: formatMoney(_, value, cost.currency),
            })),
          ...(cost.actual == null
            ? []
            : [
                {
                  id: 'actual',
                  label: _('manufacturing_backend.cost.actual', { unit: unit }),
                  value: formatMoney(_, cost.actual, cost.currency),
                },
              ]),
        ]}
      />
    }
  />
)
