// Whose folio it is, and when it was opened and closed.
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { DescriptionList, Surface } from 'faifo-design'
import { label, money, row, shown, time, tr, type Context } from '../context.ts'

export const information = (c: Context): TemplateResult => (
  <Surface
    title={tr(c, 'folio.section.information')}
    body={
      <DescriptionList
        items={[
          { id: 'guest', label: label(c, 'guest'), value: shown(row(c.data.record.partner).name) },
          {
            id: 'property',
            label: label(c, 'property'),
            value: shown(row(c.data.record.property).name),
          },
          {
            id: 'opened',
            label: tr(c, 'folio.field.openedAt'),
            value: time(c, c.data.record.openedAt),
          },
          {
            id: 'closed',
            label: tr(c, 'folio.field.closedAt'),
            value: time(c, c.data.record.closedAt),
          },
          {
            id: 'total',
            label: tr(c, 'folio.metric.activeTotal'),
            value: money(c, c.data.record.amountTotal),
          },
        ]}
      />
    }
  />
)
