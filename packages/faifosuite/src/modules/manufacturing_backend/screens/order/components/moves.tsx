import type { Translator } from '@faifoapp/ketjs'
import { Surface } from 'faifo-design'
import { dataTable } from '../../../../../ui/table.tsx'
import type { ManufacturingOrderExecutionRow } from '../types.ts'

/** The stock moves the order made. */
export const movesSection = (_: Translator, moves: ManufacturingOrderExecutionRow[]) => (
  <Surface
    title={_('manufacturing_backend.orders.moves')}
    body={dataTable(_, {
      rows: moves,
      id: (move) => String(move.id),
      columns: [
        {
          key: 'kind',
          label: _('manufacturing_backend.field.moveKind'),
          cell: (move) =>
            _.resolves(`manufacturing_backend.moveKind.${String(move.kind)}`)
              ? _(`manufacturing_backend.moveKind.${String(move.kind)}`)
              : String(move.kind),
        },
        {
          key: 'quantity',
          label: _('manufacturing_backend.field.quantity'),
          cell: (move) =>
            String((move.move as ManufacturingOrderExecutionRow | undefined)?.productUomQty ?? ''),
          align: 'end',
        },
      ],
    })}
  />
)
