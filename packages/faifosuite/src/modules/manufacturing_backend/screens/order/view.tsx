import type { Translator } from '@faifoapp/ketjs'
import { Inline, LinkButton } from 'faifo-design'
import { button } from '../../../../ui/actions.tsx'
import { notice as Notice } from '../../../../ui/state.tsx'
import { stack } from '../../../../ui/surfaces.tsx'
import { orderActions, stateBadge } from './components/actions.tsx'
import { cancelSection } from './components/cancel.tsx'
import { consumptionSection, overusedNotice, shortNotice } from './components/consumption.tsx'
import { costSection } from './components/cost.tsx'
import { floorSection } from './components/floor.tsx'
import { orderForms, type OrderFormState } from './components/forms.tsx'
import { movesSection } from './components/moves.tsx'
import { operationsSection } from './components/operations.tsx'
import { outputSection } from './components/output.tsx'
import { overviewSection } from './components/overview.tsx'
import { planSection } from './components/plan.tsx'
import { qualitySection } from './components/quality.tsx'
import { reportsSection } from './components/reports.tsx'
import { sourceSection } from './components/source.tsx'
import { PLAN_FORM } from './form.ts'
import { ProductionOrderHelp } from './help.tsx'
import type {
  ManufacturingConsumptionRow,
  ManufacturingFloorOptions,
  ManufacturingOrderCost,
  ManufacturingOrderExecutionRow,
  ManufacturingOrderOutput,
  ManufacturingOrderSource,
  ManufacturingQuality,
} from './types.ts'

/** An order page: its header and, in reading order, the sections of `components/` its state and reader call for. */
export const orderRecordParts = (
  _: Translator,
  state: OrderFormState | null,
  row: ManufacturingOrderExecutionRow,
  errors: string[] = [],
  action = `/admin/manufacturing/orders/${encodeURIComponent(String(row.id))}`,
  /** What the queue says this open order is short of, each line already worded. */
  shortages: string[] = [],
  /** The order's components and their recorded use, when the reader may record it. */
  consumption: ManufacturingConsumptionRow[] = [],
  output: ManufacturingOrderOutput = { record: false, close: false, unit: '' },
  cost: ManufacturingOrderCost | null = null,
  floor: ManufacturingFloorOptions | null = null,
  quality: ManufacturingQuality | null = null,
  source: ManufacturingOrderSource | null = null,
) => {
  const forms = orderForms(state, row.version, floor?.refused)
  const { OrderActions } = forms
  const recording =
    ['confirmed', 'in_progress'].includes(String(row.state)) &&
    (consumption.length > 0 || floor?.recordUse === true)
  // Cancelling asks why, and stops once output is booked: then the order closes instead.
  const cancellable =
    ['draft', 'confirmed', 'in_progress'].includes(String(row.state)) &&
    !(Number(row.quantityProduced ?? 0) > 0) &&
    floor?.may?.cancel !== false
  const workOrders = (row.workOrders as ManufacturingOrderExecutionRow[] | undefined) ?? []
  const moves = (row.moves as ManufacturingOrderExecutionRow[] | undefined) ?? []
  const produced = Number(row.quantityProduced ?? 0)
  const planned = Number(row.productQty)
  const open = ['confirmed', 'in_progress'].includes(String(row.state))
  const actions = orderActions(_, row.state, produced).filter(
    (entry) => floor?.may?.[entry.value as 'confirm' | 'start' | 'complete'] !== false,
  )
  // A draft is saved and confirmed with its materials (M11): both buttons post the plan's form.
  const plan = row.state === 'draft' ? (floor?.plan ?? null) : null
  const planButtons = plan
    ? [
        ...(plan.save
          ? [
              button({
                label: _('manufacturing_backend.action.saveChanges'),
                type: 'submit',
                form: PLAN_FORM,
                name: 'action',
                value: 'plan',
                variant: 'secondary',
              }),
            ]
          : []),
        ...actions.map((entry) =>
          button({
            label: entry.label,
            type: 'submit',
            form: PLAN_FORM,
            name: 'action',
            value: entry.value,
            variant: entry.variant,
          }),
        ),
      ]
    : []
  return {
    title: String(row.name),
    status: stateBadge(_, row.state),
    actions:
      floor?.back || actions.length || planButtons.length ? (
        <Inline
          gap="compact"
          wrap
          items={[
            floor?.back ? (
              <LinkButton
                label={_('manufacturing_backend.action.back')}
                href={floor.back}
                variant="secondary"
              />
            ) : null,
            planButtons.length ? (
              <Inline gap="compact" wrap items={planButtons} />
            ) : actions.length ? (
              <OrderActions
                label={_('manufacturing_backend.orders.detail')}
                action={action}
                actions={actions}
              />
            ) : null,
          ].filter((item) => item !== null)}
        />
      ) : undefined,
    body: () =>
      stack([
        <ProductionOrderHelp lang={_.locale === 'en' ? 'en' : 'vi'} />,
        errors.length ? (
          <Notice
            tone="danger"
            title={_('manufacturing_backend.error.invalid')}
            message={errors.join(' · ')}
          />
        ) : null,
        shortages.length ? (
          <Notice
            tone="warning"
            title={_('manufacturing_backend.orders.shortTitle')}
            message={shortages.join(' · ')}
          />
        ) : null,
        shortNotice(_, consumption),
        floor?.what ? overviewSection(_, row, floor.what, produced) : null,
        plan ? planSection(_, plan, action, forms) : null,
        overusedNotice(_, consumption),
        recording ? consumptionSection(_, consumption, floor, action, forms) : null,
        floor?.reports?.length ? reportsSection(_, floor.reports) : null,
        open && (output.record || (output.close && produced > 0))
          ? outputSection(_, { output, produced, planned, weigh: floor?.weigh, action }, forms)
          : null,
        source && source.kind !== 'manual' ? sourceSection(_, source) : null,
        quality?.checks.length ? qualitySection(_, quality, action, forms) : null,
        cost ? costSection(_, cost, output.unit) : null,
        open && floor?.manage ? floorSection(_, consumption, floor.product, action, forms) : null,
        row.state === 'done' && row.closedShort ? (
          <Notice
            tone="warning"
            title={_('manufacturing_backend.output.closedShort')}
            message={_('manufacturing_backend.output.made', {
              produced: String(produced),
              planned: String(planned),
              unit: output.unit,
            })}
          />
        ) : null,
        row.state === 'cancelled' && row.cancelReason ? (
          <Notice
            tone="info"
            title={_('manufacturing_backend.field.cancelReason')}
            message={String(row.cancelReason)}
          />
        ) : null,
        workOrders.length
          ? operationsSection(
              _,
              workOrders,
              action,
              { open: floor?.workLinks, work: floor?.may?.work },
              forms,
            )
          : null,
        moves.length ? movesSection(_, moves) : null,
        cancellable ? cancelSection(_, action, forms) : null,
      ]),
  }
}

export type OrderRecordInput =
  Parameters<typeof orderRecordParts> extends [Translator, OrderFormState | null, ...infer Input]
    ? Input
    : never
