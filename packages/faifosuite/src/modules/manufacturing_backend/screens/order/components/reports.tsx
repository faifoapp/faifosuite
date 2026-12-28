import type { Translator } from '@faifoapp/ketjs'
import { Surface } from 'faifo-design'
import { formatDateTime } from '../../../../../ui/format.ts'
import { dataTable } from '../../../../../ui/table.tsx'
import type { ManufacturingConsumptionReport } from '../types.ts'

/** The records of use on the order, latest first (M11). */
export const reportsSection = (_: Translator, reports: ManufacturingConsumptionReport[]) => (
  // The surface takes the anchor a sale's "View report log" opens at.
  <Surface
    id="manufacturing-order-reports"
    title={_('manufacturing_backend.reports.title')}
    body={dataTable(_, {
      rows: reports,
      id: (report) => report.id,
      columns: [
        {
          key: 'recordedAt',
          label: _('manufacturing_backend.reports.recordedAt'),
          cell: (report) =>
            formatDateTime(_.locale, Date.parse(report.recordedAt), {
              dateStyle: 'short',
              timeStyle: 'short',
            }),
          priority: 'primary',
        },
        {
          key: 'recordedBy',
          label: _('manufacturing_backend.reports.recordedBy'),
          cell: (report) => report.recordedBy,
        },
        {
          key: 'reportedBy',
          label: _('manufacturing_backend.reports.reportedBy'),
          cell: (report) =>
            !report.forSale && report.reportedBy === report.recordedBy
              ? _('manufacturing_backend.consume.selfCounted')
              : report.reportedBy,
        },
        {
          key: 'pickingId',
          label: _('manufacturing_backend.reports.picking'),
          // A save that only changed lines issued nothing: the cell stays empty.
          cell: (report) => report.pickingId ?? '',
        },
        {
          key: 'lines',
          label: _('manufacturing_backend.reports.lines'),
          cell: (report) =>
            [
              ...(report.removed ?? []).map((product) =>
                _('manufacturing_backend.reports.removed', { product }),
              ),
              ...(report.added ?? []).map((product) => _('manufacturing_backend.reports.added', { product })),
              ...report.lines.map((line) =>
                line.pieces == null
                  ? `${line.product}: ${line.quantity} ${line.unit}`
                  : _('manufacturing_backend.reports.linePieces', {
                      product: line.product,
                      quantity: line.quantity,
                      unit: line.unit,
                      pieces: line.pieces,
                    }),
              ),
            ].join(' · '),
        },
      ],
    })}
  />
)
