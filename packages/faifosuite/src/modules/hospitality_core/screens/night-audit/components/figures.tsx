// What closing the date would post, before anything is written.
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { CardGrid, formatMoney, Metric } from '../../../../../ui/page-kit.ts'
import type { NightAuditPreview } from '../data.ts'

export const nightAuditFigures = (_: Translator, preview: NightAuditPreview): TemplateResult => {
  const figure = (id: string, name: string, value: string | number) => ({
    id,
    label: _(`hospitality_core.nightAudit.metric.${name}`),
    value: String(value),
  })
  return (
    <CardGrid
      items={[
        figure('in-house', 'inHouse', preview.inHouseCount),
        figure('room-nights', 'roomNights', preview.roomNightCount),
        figure('held-arrivals', 'heldArrivals', preview.heldCount),
        figure('services', 'servicesDue', preview.serviceDue),
        figure('rent', 'rentDue', preview.rentDue),
        figure('night-audit-amount', 'estimated', formatMoney(_, preview.estimatedAmount)),
      ]}
      id={(item) => item.id}
      card={(item) => <Metric label={item.label} value={item.value} tone="neutral" />}
    />
  )
}
