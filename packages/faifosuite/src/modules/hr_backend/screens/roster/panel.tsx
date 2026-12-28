// One branch's week inside the roster workspace: generate, publish, reopen, and its shifts.
import {
  ActionGroup,
  Badge,
  Button,
  EmptyState,
  FaifoTable,
  Inline,
  RecordActions,
  Section,
} from 'faifo-design'
import {
  createRecordPanel,
  type RecordContext,
  type RecordDefinition,
} from '../../../../ui/client/record-runtime.tsx'
import {
  RecordCloseTrigger,
  RecordDialogTrigger,
  RecordFieldForm,
} from '../../../../ui/client/record-form.tsx'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { pageLanguage, tableLabels } from '../shared/panel-words.ts'
import { rosterReopenForm } from './form.ts'
import { ROSTER_KIND, rosterContextPath } from './paths.ts'
import type { RosterData, RosterShift } from './types.ts'

type Context = RecordContext<RosterData>
const t = (c: Context, key: string) => c.t(`hr_backend.${key}`)
const formId = (command: string) => `hr-roster-${command}`

/** The panel's commands without fields of their own; their buttons submit them by id. */
const commandForms = (c: Context) =>
  (['generate', 'publish'] as const)
    .filter((command) => c.data.permissions[command])
    .map((command) => <RecordFieldForm id={formId(command)} kind={c.kind} command={command} fields={[]} />)

const actions = (c: Context) => {
  const { generate, publish, reopen } = c.data.permissions
  return [
    ...(generate
      ? [
          <Button
            type="submit"
            form={formId('generate')}
            label={t(c, c.data.roster ? 'action.regenerate' : 'action.generate')}
            variant={publish ? 'secondary' : 'primary'}
            disabled={c.busy}
          />,
        ]
      : []),
    ...(publish
      ? [
          <Button
            type="submit"
            form={formId('publish')}
            label={t(c, 'action.publish')}
            variant="primary"
            disabled={c.busy}
          />,
        ]
      : []),
    ...(reopen
      ? [
          <RecordDialogTrigger dialog="reopen">
            <Button label={t(c, 'action.reopen')} variant="secondary" disabled={c.busy} />
          </RecordDialogTrigger>,
        ]
      : []),
  ]
}

const shiftTable = (c: Context) => (
  <FaifoTable<RosterShift>
    columns={(['employee', 'date', 'start', 'stop'] as const).map((key) => ({
      key,
      label: t(
        c,
        { employee: 'field.employee', date: 'field.date', start: 'field.startAt', stop: 'field.stopAt' }[key],
      ),
      ...(key === 'employee' ? { priority: 'primary' as const, width: 'wide' as const } : {}),
      cell: (row: RosterShift) => row[key],
    }))}
    rows={c.data.shifts}
    id={(row) => row.id}
    responsive="stack"
    labels={tableLabels(c, {
      loading: 'hr_backend.roster.loading',
      empty: 'hr_backend.empty.shifts',
      emptyHint: 'hr_backend.empty.shiftsHint',
    })}
  />
)

export const rosterPanelDefinition: RecordDefinition<RosterData> = {
  kind: ROSTER_KIND,
  labels: () => USER_RECORD_LABELS[pageLanguage()],
  context: {
    route: (id) => `${rosterContextPath(encodeURIComponent(id))}?lang=${pageLanguage()}`,
    query: ['company', 'branch'],
  },
  title: () => '',
  body: (c) => {
    const state = c.data.roster?.state
    return (
      <>
        <Section
          title={`${t(c, 'roster.week')} ${c.data.weekLabel}`}
          actions={
            <Inline
              items={[
                ...(state
                  ? [
                      <Badge
                        label={t(c, `state.${state}`)}
                        tone={state === 'published' ? 'positive' : 'neutral'}
                      />,
                    ]
                  : []),
                <ActionGroup actions={actions(c)} />,
              ]}
            />
          }
          body={
            c.data.shifts.length ? (
              shiftTable(c)
            ) : (
              <EmptyState
                title={t(c, c.data.roster ? 'empty.shifts' : 'empty.week')}
                message={t(c, c.data.roster ? 'empty.shiftsHint' : 'empty.weekHint')}
              />
            )
          }
        />
        {commandForms(c)}
      </>
    )
  },
  dialogs: {
    reopen: {
      size: 'small',
      visible: (c) => c.data.permissions.reopen,
      title: (c) => t(c, 'roster.reopenTitle'),
      description: (c) => c.data.weekLabel,
      view: (c) => (
        <RecordFieldForm
          id={formId('reopen')}
          kind={c.kind}
          command="reopen"
          fields={[
            {
              id: 'hr-roster-reason',
              name: 'reason',
              type: 'textarea',
              span: 'full',
              rows: 3,
              label: t(c, 'field.reason'),
              required: true,
              value: c.draft('reason', t(c, 'roster.reopenReason')),
              error: c.fieldError('reason'),
              disabled: c.busy,
            },
          ]}
        />
      ),
      actions: (c) => (
        <RecordActions
          actions={[
            <RecordCloseTrigger>
              <Button label={t(c, 'action.cancel')} variant="secondary" />
            </RecordCloseTrigger>,
            <Button
              type="submit"
              form={formId('reopen')}
              label={t(c, 'action.reopen')}
              variant="primary"
              loading={c.busy}
            />,
          ]}
        />
      ),
    },
  },
  commands: {
    generate: {
      fn: 'hr.roster.generate',
      refreshOnRefusal: true,
      input: (_form, c) => ({ branchId: c.data.branchId, weekStart: c.data.weekStart }),
      after: 'refresh',
    },
    publish: {
      fn: 'hr.roster.managePublish',
      refreshOnRefusal: true,
      input: (_form, c) => ({ id: c.data.roster!.id, version: c.data.roster!.version }),
      after: 'refresh',
    },
    reopen: {
      fn: 'hr.roster.manageReopen',
      form: rosterReopenForm,
      input: (form, c) => ({ id: c.data.roster!.id, reason: String(form.get('reason') ?? '') }),
      after: { dialog: null },
    },
  },
}

export const rosterPanel = createRecordPanel(rosterPanelDefinition)
