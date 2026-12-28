import { Button, Stack, Surface } from 'faifo-design'
import { createRecordPageRuntime } from '../../../../ui/client/record-page-runtime.ts'
import { RecordFieldForm } from '../../../../ui/client/record-form.tsx'
import type { RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import { registerPath } from '../../navigation.ts'
import { posFieldGrid, type PosField } from '../../shared/fields.tsx'
import { PosOrdersTable, type PosOrderRow } from '../../shared/orders-table.tsx'
import type { PosRecordData } from '../../shared/record-actions.tsx'
import { posCommand } from '../../shared/record-command.ts'
import { createOrderForm } from './form.ts'

export type PosRegisterData = PosRecordData & {
  title: string
  orders: PosOrderRow[]
  /** The new-order form, for whoever may create one in this shift. */
  createFields: PosField[] | null
  /** The page of a new order, with `{id}` for its id and this register as its way back. */
  orderHref: string
}

const kind = 'pos.register'
const createForm = 'pos-register-create'

/** The register's own work, inside its workspace page: start an order, or reopen one of the shift. */
export const registerDefinition: RecordDefinition<PosRegisterData> = {
  kind,
  cache: false,
  pageRuntime: () => createRecordPageRuntime({ kind }),
  context: { route: (id) => `${registerPath(encodeURIComponent(id))}/context`, query: ['returnTo'] },
  title: (c) => c.data.title,
  body: (c) => (
    <Stack
      items={[
        c.data.createFields ? (
          <Surface
            title={c.t('pos_backend.section.newOrder')}
            body={
              <RecordFieldForm
                id={createForm}
                kind={kind}
                command="create"
                noValidate
                fields={[]}
                body={posFieldGrid(c, createForm, c.data.createFields, 2)}
                actions={[
                  <Button
                    type="submit"
                    label={c.t('pos_backend.action.newOrder')}
                    variant="primary"
                    disabled={c.busy}
                  />,
                ]}
              />
            }
          />
        ) : null,
        <PosOrdersTable t={c.t} rows={c.data.orders} title={c.t('pos_backend.section.shiftOrders')} />,
      ]}
    />
  ),
  commands: {
    create: posCommand('register.create', createOrderForm, {
      refreshOnRefusal: true,
      navigate: (value, c) =>
        c.data.orderHref.replace('{id}', encodeURIComponent(String((value as { id: string }).id))),
    }),
  },
}
