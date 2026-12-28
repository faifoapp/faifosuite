import type { Translator } from '@faifoapp/ketjs'
import { Surface } from 'faifo-design'
import type { FaifoGridIslandConfig } from 'faifo-design'
import { ketGridLocale } from '../../../../../ui/ket-grid-locale.ts'
import { notice as Notice } from '../../../../../ui/state.tsx'
import { stack } from '../../../../../ui/surfaces.tsx'
import { CONSUME_FORM } from '../form.ts'
import type { ManufacturingConsumptionRow, ManufacturingFloorOptions } from '../types.ts'
import type { OrderForms } from './forms.tsx'

/** What the use grid shows of a line: before anything is recorded on a free order, what the BOM asks. */
const shownUse = (row: ManufacturingConsumptionRow, prefill: boolean) =>
  prefill ? Math.max(Number(row.need), Number(row.consumed)) : Number(row.consumed)

const consumptionGrid = (
  _: Translator,
  rows: ManufacturingConsumptionRow[],
  searchProducts = false,
  counted = false,
  lines: { fixed?: boolean; prefill?: boolean } = {},
): FaifoGridIslandConfig => ({
  label: _('manufacturing_backend.consume.title'),
  ...ketGridLocale(_.locale === 'en' ? 'en' : 'vi'),
  columns: [
    // Without a BOM or under a flexible one the BOM only starts the lines (M11, M12): a line nothing
    // was recorded against may take another product. A BOM that warns or blocks keeps them (Q18).
    {
      key: 'productId',
      label: _('manufacturing_backend.field.component'),
      type: 'combobox',
      editable: true,
      required: true,
      lockedBy: 'productLocked',
      options: rows.map((row) => ({ value: row.productId, label: row.product })),
      resets: ['unit'],
      ...(searchProducts
        ? { search: { listFunction: 'product.listVariants', labelField: 'displayName' } }
        : {}),
      width: 240,
      grow: 1,
    },
    { key: 'need', label: _('manufacturing_backend.consume.need'), type: 'number' },
    // Typed pieces become the total on the server; a component not counted in pieces keeps it locked.
    ...(counted || rows.some((row) => row.pieces)
      ? [
          {
            key: 'pieces',
            label: _('manufacturing_backend.consume.pieces'),
            type: 'number' as const,
            editable: true,
            min: 0,
            width: 96,
            lockedBy: 'piecesLocked',
          },
        ]
      : []),
    // A total, and never below what is already recorded: returning the excess is its own action.
    {
      key: 'consumed',
      label: _('manufacturing_backend.consume.consumed'),
      type: 'number',
      editable: true,
      minField: 'recorded',
    },
    { key: 'returned', label: _('manufacturing_backend.consume.returned'), type: 'number' },
    { key: 'unit', label: _('manufacturing_backend.field.uom'), type: 'text' },
    // A line used below zero says so (M11).
    { key: 'note', label: _('manufacturing_backend.consume.note'), type: 'text', width: 120 },
  ],
  rows: rows.map((row) => ({
    id: row.productId,
    productId: row.productId,
    need: Number(row.need),
    consumed: shownUse(row, lines.prefill === true),
    recorded: Number(row.consumed),
    returned: Number(row.returned ?? 0),
    unit: row.unit,
    used: row.used === true,
    // Under a BOM that warns or blocks, a line it gave keeps its product (Q18).
    productLocked: row.used === true || (lines.fixed === true && row.extra !== true),
    note: Number(row.short ?? 0) > 1e-9 ? _('manufacturing_backend.consume.shortNote') : '',
    ...(row.pieces
      ? {
          pieces: row.pieces.value == null ? null : Number(row.pieces.value),
          piecesLocked: !row.pieces.enabled,
        }
      : {}),
  })),
  name: 'components',
  form: CONSUME_FORM,
  visibleRows: 8,
  // A line added here needs nothing, under any policy (Q22); one already recorded against is kept,
  // though its use still grows.
  newRow: {
    productId: '',
    need: 0,
    consumed: 0,
    recorded: 0,
    returned: 0,
    unit: '',
    used: false,
    productLocked: false,
    note: '',
    ...(counted || rows.some((row) => row.pieces) ? { pieces: null, piecesLocked: false } : {}),
  },
  removable: true,
  keptField: 'used',
})

/** Names the components used beyond what the source held, if any. */
export const shortNotice = (_: Translator, consumption: ManufacturingConsumptionRow[]) => {
  // Used below zero: the source lacked it and its stock went negative (M11).
  const short = consumption.filter((entry) => Number(entry.short ?? 0) > 1e-9)
  return short.length ? (
    <Notice
      tone="warning"
      title={_('manufacturing_backend.consume.shortUsed')}
      message={short
        .map((entry) =>
          _('manufacturing_backend.consume.shortItem', {
            product: entry.product,
            short: String(entry.short),
            unit: entry.unit,
          }),
        )
        .join(' · ')}
    />
  ) : null
}

/** Names the components used beyond what the BOM asks, if any. */
export const overusedNotice = (_: Translator, consumption: ManufacturingConsumptionRow[]) => {
  // A line the order added needs nothing: using it is not using more than the BOM.
  const overused = consumption.filter(
    (entry) => !entry.extra && Number(entry.consumed) > Number(entry.need) + 1e-9,
  )
  return overused.length ? (
    <Notice
      tone="warning"
      title={_('manufacturing_backend.consume.overused')}
      message={overused
        .map((entry) => `${entry.product}: ${entry.consumed} / ${entry.need} ${entry.unit}`)
        .join(' · ')}
    />
  ) : null
}

/** The components' use so far and the form that records more. */
export const consumptionSection = (
  _: Translator,
  consumption: ManufacturingConsumptionRow[],
  floor: ManufacturingFloorOptions | null,
  action: string,
  { OrderForm, OrderGrid }: OrderForms,
) => (
  <Surface
    title={_('manufacturing_backend.consume.title')}
    description={_(
      floor?.fixedLines
        ? 'manufacturing_backend.consume.fixedHelp'
        : floor?.prefill
          ? 'manufacturing_backend.consume.prefillHelp'
          : 'manufacturing_backend.consume.freeHelp',
    )}
    body={stack([
      <OrderGrid
        id="manufacturing-order-components"
        config={consumptionGrid(_, consumption, floor?.searchProducts === true, floor?.countPieces === true, {
          fixed: floor?.fixedLines === true,
          prefill: floor?.prefill === true,
        })}
      />,
      <OrderForm
        columns={3}
        id={CONSUME_FORM}
        action={action}
        hidden={{ action: 'consume' }}
        fields={[
          // Sales names who on the floor reported the figures; the floor counted them itself
          // unless it says otherwise (M11).
          {
            name: 'reportedBy',
            label: _('manufacturing_backend.consume.reportedBy'),
            type: 'select',
            required: floor?.forSale === true,
            value: '',
            options: [
              {
                value: '',
                label: floor?.forSale
                  ? _('manufacturing_backend.consume.chooseReporter')
                  : _('manufacturing_backend.consume.selfCounted'),
              },
              ...(floor?.reporters ?? []).map((person) => ({ value: person.id, label: person.name })),
            ],
          },
          ...(floor?.warning
            ? [
                {
                  name: 'confirmOveruse',
                  label: _('manufacturing_backend.consume.confirmOveruse'),
                  type: 'checkbox' as const,
                },
              ]
            : []),
        ]}
        submit={_('manufacturing_backend.consume.record')}
        submitVariant="primary"
      />,
    ])}
  />
)
