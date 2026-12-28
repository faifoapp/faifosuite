import { Button, DataTable, DescriptionList, Notice, Section, Stack, Surface } from 'faifo-design'
import { html, trustedMarkup } from '@faifoapp/ketjs-view'
import { badge } from '../../../../ui/primitives.tsx'
import { createRecordPageRuntime } from '../../../../ui/client/record-page-runtime.ts'
import { RecordCommandForm, RecordFieldForm } from '../../../../ui/client/record-form.tsx'
import type { RecordContext, RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import { ORDERS_PATH } from '../../navigation.ts'
import { posFieldGrid, type PosField } from '../../shared/fields.tsx'
import { ORDER_TONES } from '../../shared/orders-table.tsx'
import { posCommandButton, posPageActions, type PosRecordData } from '../../shared/record-actions.tsx'
import { posCommand } from '../../shared/record-command.ts'
import { OrderLines, type PosOrderLine } from './components/lines.tsx'
import { addLineForm, addPaymentForm, buyerForm } from './forms.ts'

export type PosOrderData = PosRecordData & {
  revision: number
  title: string
  state: string
  stateLabel: string
  facts: Array<{ id: string; label: string; value: string }>
  /** What another module says of the order (`pos_backend:order.loyalty`), as markup. */
  integration: string
  /** An external payment holds the order. */
  locked: boolean
  lines: PosOrderLine[]
  payments: Array<{ id: string; method: string; reference: string; amount: string }>
  /** The forms this order still takes from this viewer. */
  lineFields: PosField[] | null
  paymentFields: PosField[] | null
  buyerFields: PosField[] | null
  can: { validate: boolean; cancel: boolean; refund: boolean }
}

type Context = RecordContext<PosOrderData>
const kind = 'pos.order'
const commandForm = 'pos-order-commands'

const form = (c: Context, command: 'line' | 'payment' | 'buyer', fields: PosField[], submit: string) => (
  <RecordFieldForm
    id={`pos-order-${command}`}
    kind={kind}
    command={command}
    noValidate
    fields={[]}
    hidden={{ revision: String(c.data.revision) }}
    body={posFieldGrid(c, `pos-order-${command}`, fields)}
    actions={[<Button type="submit" label={c.t(submit)} variant="secondary" disabled={c.busy} />]}
  />
)

const payments = (c: Context) => (
  <DataTable
    rows={c.data.payments}
    id={(row) => row.id}
    label={c.t('pos_backend.payments.title')}
    responsive="scroll"
    emptyTitle={c.t('pos_backend.payments.empty')}
    emptyMessage={c.t('pos_backend.payments.emptyHint')}
    columns={[
      {
        key: 'method',
        label: c.t('pos_backend.field.paymentMethod'),
        priority: 'primary',
        cell: (row) => row.method,
      },
      { key: 'reference', label: c.t('pos_backend.field.reference'), cell: (row) => row.reference },
      {
        key: 'amount',
        label: c.t('pos_backend.field.amount'),
        align: 'end',
        kind: 'currency',
        cell: (row) => row.amount,
      },
    ]}
  />
)

export const orderDefinition: RecordDefinition<PosOrderData> = {
  kind,
  size: 'large',
  cache: false,
  pageRuntime: () => createRecordPageRuntime({ kind }),
  context: {
    route: (id) => `${ORDERS_PATH}/${encodeURIComponent(id)}/context`,
    query: ['returnTo'],
  },
  title: (c) => c.data.title,
  status: (c) => badge(c.data.stateLabel, ORDER_TONES[c.data.state] ?? 'neutral', c.data.state),
  pageActions: (c) => {
    const { validate, cancel, refund } = c.data.can
    return posPageActions(c, [
      ...(cancel
        ? [posCommandButton(c, commandForm, 'cancel', 'pos_backend.action.cancel', 'destructive')]
        : []),
      ...(refund ? [posCommandButton(c, commandForm, 'refund', 'pos_backend.action.refund')] : []),
      ...(validate
        ? [posCommandButton(c, commandForm, 'validate', 'pos_backend.action.validate', 'primary')]
        : []),
    ])
  },
  body: (c) => (
    <>
      <RecordCommandForm kind={kind} id={commandForm} hidden={{ revision: String(c.data.revision) }} />
      <Stack
        items={[
          c.data.locked ? (
            <Notice
              tone="warning"
              title={c.t('pos_backend.locked.title')}
              message={c.t('pos_backend.refusal.paymentLocked')}
            />
          ) : null,
          <Surface
            title={c.t('pos_backend.section.facts')}
            body={<DescriptionList columns="auto" items={c.data.facts} />}
          />,
          c.data.integration ? html`${trustedMarkup(c.data.integration)}` : null,
          <Surface
            title={c.t('pos_backend.lines.title')}
            body={
              <Stack
                divided
                items={[
                  <OrderLines t={c.t} rows={c.data.lines} />,
                  c.data.lineFields ? (
                    <Section
                      title={c.t('pos_backend.lines.add')}
                      body={form(c, 'line', c.data.lineFields, 'pos_backend.action.addProduct')}
                    />
                  ) : null,
                ]}
              />
            }
          />,
          c.data.buyerFields ? (
            <Surface
              title={c.t('pos_backend.buyer.title')}
              body={form(c, 'buyer', c.data.buyerFields, 'pos_backend.action.saveBuyer')}
            />
          ) : null,
          <Surface
            title={c.t('pos_backend.payments.title')}
            body={
              <Stack
                divided
                items={[
                  payments(c),
                  c.data.paymentFields ? (
                    <Section
                      title={c.t('pos_backend.action.addPayment')}
                      body={form(c, 'payment', c.data.paymentFields, 'pos_backend.action.addPayment')}
                    />
                  ) : null,
                ]}
              />
            }
          />,
        ]}
      />
    </>
  ),
  commands: {
    line: posCommand('order.line', addLineForm, { after: 'refresh', refreshOnRefusal: true }),
    buyer: posCommand('order.buyer', buyerForm, { after: 'refresh', refreshOnRefusal: true }),
    payment: posCommand('order.payment', addPaymentForm, { after: 'refresh', refreshOnRefusal: true }),
    validate: posCommand('order.validate', null, {
      after: 'refresh',
      refreshOnRefusal: true,
      confirm: (c) => c.t('pos_backend.confirm.validate'),
    }),
    cancel: posCommand('order.cancel', null, {
      after: 'refresh',
      refreshOnRefusal: true,
      confirm: (c) => c.t('pos_backend.confirm.cancel'),
    }),
    refund: posCommand('order.refund', null, {
      refreshOnRefusal: true,
      confirm: (c) => c.t('pos_backend.confirm.refund'),
      after: 'refresh',
    }),
  },
}
