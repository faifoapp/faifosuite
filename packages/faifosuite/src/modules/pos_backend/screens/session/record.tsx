import { Button, DescriptionList, LinkButton, Stack, Surface } from 'faifo-design'
import { badge } from '../../../../ui/primitives.tsx'
import { createRecordPageRuntime } from '../../../../ui/client/record-page-runtime.ts'
import { RecordCommandForm, RecordFieldForm } from '../../../../ui/client/record-form.tsx'
import type { RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import { SESSIONS_PATH } from '../../navigation.ts'
import { posFieldGrid, type PosField } from '../../shared/fields.tsx'
import { PosOrdersTable, SESSION_TONES, type PosOrderRow } from '../../shared/orders-table.tsx'
import { posCommandButton, posPageActions, type PosRecordData } from '../../shared/record-actions.tsx'
import { posCommand } from '../../shared/record-command.ts'
import { closeSessionForm } from './form.ts'

export type PosSessionData = PosRecordData & {
  revision: number
  title: string
  state: string
  stateLabel: string
  facts: Array<{ id: string; label: string; value: string }>
  orders: PosOrderRow[]
  /** The closing form, while the shift is being counted and the viewer may close it. */
  closeFields: PosField[] | null
  /** The register of an open shift, for whoever may read its orders. */
  registerHref: string | null
  can: { open: boolean; closing: boolean }
}

const kind = 'pos.session'
const commandForm = 'pos-session-commands'
const closeForm = 'pos-session-close'

export const sessionDefinition: RecordDefinition<PosSessionData> = {
  kind,
  size: 'large',
  cache: false,
  pageRuntime: () => createRecordPageRuntime({ kind }),
  context: {
    route: (id) => `${SESSIONS_PATH}/${encodeURIComponent(id)}/context`,
    query: ['returnTo'],
  },
  title: (c) => c.data.title,
  status: (c) => badge(c.data.stateLabel, SESSION_TONES[c.data.state] ?? 'neutral', c.data.state),
  pageActions: (c) =>
    posPageActions(c, [
      ...(c.data.can.closing
        ? [posCommandButton(c, commandForm, 'closing', 'pos_backend.action.startClosing')]
        : []),
      ...(c.data.can.open
        ? [posCommandButton(c, commandForm, 'open', 'pos_backend.action.openSession', 'primary')]
        : []),
      ...(c.data.registerHref
        ? [
            <LinkButton
              label={c.t('pos_backend.action.openRegister')}
              href={c.data.registerHref}
              variant="primary"
            />,
          ]
        : []),
      ...(c.data.closeFields
        ? [
            <Button
              type="submit"
              form={closeForm}
              label={c.t('pos_backend.action.closeSession')}
              variant="primary"
              disabled={c.busy}
            />,
          ]
        : []),
    ]),
  body: (c) => (
    <>
      <RecordCommandForm kind={kind} id={commandForm} hidden={{ revision: String(c.data.revision) }} />
      <Stack
        items={[
          <Surface
            title={c.t('pos_backend.section.shift')}
            body={<DescriptionList columns="auto" items={c.data.facts} />}
          />,
          c.data.closeFields ? (
            <Surface
              title={c.t('pos_backend.close.title')}
              body={
                <RecordFieldForm
                  id={closeForm}
                  kind={kind}
                  command="close"
                  noValidate
                  fields={[]}
                  hidden={{ revision: String(c.data.revision) }}
                  body={posFieldGrid(c, closeForm, c.data.closeFields)}
                />
              }
            />
          ) : null,
          <PosOrdersTable t={c.t} rows={c.data.orders} title={c.t('pos_backend.section.shiftOrders')} />,
        ]}
      />
    </>
  ),
  commands: {
    open: posCommand('session.open', null, { after: 'refresh', refreshOnRefusal: true }),
    closing: posCommand('session.closing', null, {
      after: 'refresh',
      refreshOnRefusal: true,
      confirm: (c) => c.t('pos_backend.confirm.closing'),
    }),
    close: posCommand('session.close', closeSessionForm, { after: 'refresh', refreshOnRefusal: true }),
  },
}
