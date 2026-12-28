import type { Translator } from '@faifoapp/ketjs'
import { Surface } from 'faifo-design'
import { inScope } from '../../../../../ui/scope.ts'
import { dataTable } from '../../../../../ui/table.tsx'
import type { ManufacturingOrderExecutionRow } from '../types.ts'
import { stateBadge, workActions } from './actions.tsx'
import type { OrderForms } from './forms.tsx'

/** The order's operations, each with its link and what may be done to it now. */
export const operationsSection = (
  _: Translator,
  workOrders: ManufacturingOrderExecutionRow[],
  action: string,
  may: { open?: boolean; work?: boolean },
  { OrderActions }: OrderForms,
) => {
  const workAction = (work: ManufacturingOrderExecutionRow) => {
    const target = new URL(action, 'http://ket.local')
    target.searchParams.set('workOrderId', String(work.id))
    target.searchParams.set('workOrderVersion', String(work.version))
    return `${target.pathname}${target.search}`
  }
  return (
    <Surface
      title={_('manufacturing_backend.field.operation')}
      body={dataTable(_, {
        rows: workOrders,
        id: (work) => String(work.id),
        // A reader who may not open an operation, as sales recording for the floor, sees no link.
        rowHref:
          may.open === false
            ? undefined
            : (work) =>
                inScope(
                  new URL(action, 'http://ket.local'),
                  `/admin/manufacturing/work/${encodeURIComponent(String(work.id))}`,
                ),
        columns: [
          {
            key: 'name',
            label: _('manufacturing_backend.field.name'),
            cell: (work) => String(work.name),
            priority: 'primary',
          },
          {
            key: 'state',
            label: _('manufacturing_backend.field.state'),
            cell: (work) => stateBadge(_, work.state, true),
          },
          {
            key: 'actions',
            label: _('manufacturing_backend.field.actions'),
            cell: (work) => {
              const actions = may.work === false ? [] : workActions(_, work.state)
              return actions.length ? <OrderActions action={workAction(work)} actions={actions} /> : ''
            },
          },
        ],
      })}
    />
  )
}
