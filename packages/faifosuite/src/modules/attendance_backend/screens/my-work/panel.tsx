// The signed-in employee's own work: clock in or out, shifts, attendance and leave.
import {
  Badge,
  Button,
  DescriptionList,
  EmptyState,
  FaifoTable,
  Inline,
  RecordActions,
  Section,
  Stack,
  type FaifoTableServerProps,
  type FieldProps,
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
import { LEAVE_TONES } from '../../../hr_backend/screens/leaves/components/columns.ts'
import { pageLanguage, tableLabels } from '../../../hr_backend/screens/shared/panel-words.ts'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { LEAVE_PORTIONS, leaveRequestForm } from './form.ts'
import { MY_WORK_CONTEXT, MY_WORK_KIND } from './paths.ts'
import type { MyWorkData, WorkRow } from './types.ts'

type Context = RecordContext<MyWorkData>
const PUNCH_FORM = 'my-work-punch'
const LEAVE_FORM = 'my-work-leave'
const t = (c: Context, key: string) => c.t(`attendance_backend.${key}`)

/** One list of the page, or why it is empty. */
const list = <Row extends { id: string }>(
  c: Context,
  empty: 'schedule' | 'sessions' | 'leaves',
  rows: Row[],
  columns: FaifoTableServerProps<Row>['columns'],
) =>
  rows.length ? (
    <FaifoTable<Row>
      columns={columns}
      rows={rows}
      id={(row) => row.id}
      responsive="stack"
      labels={tableLabels(c, {
        loading: 'attendance_backend.my.loading',
        empty: `attendance_backend.empty.${empty}`,
        emptyHint: `attendance_backend.empty.${empty}Hint`,
      })}
    />
  ) : (
    <EmptyState title={t(c, `empty.${empty}`)} message={t(c, `empty.${empty}Hint`)} />
  )

const hourColumns = <Row extends WorkRow>(c: Context): FaifoTableServerProps<Row>['columns'] => [
  { key: 'date', label: t(c, 'field.date'), priority: 'primary', cell: (row) => row.date },
  { key: 'start', label: t(c, 'field.start'), cell: (row) => row.start },
  { key: 'stop', label: t(c, 'field.stop'), cell: (row) => row.stop },
]

const clockSection = (c: Context) => {
  const { on, since, branch } = c.data.clock
  return (
    <Section
      title={t(c, 'my.clock')}
      description={
        on ? [since && `${t(c, 'my.clockSince')} ${since}`, branch].filter(Boolean).join(' · ') : null
      }
      actions={
        <Inline
          items={[
            <Badge label={t(c, on ? 'clock.on' : 'clock.off')} tone={on ? 'positive' : 'neutral'} />,
            ...(c.data.permissions.punch
              ? [
                  <Button
                    type="submit"
                    form={PUNCH_FORM}
                    label={t(c, on ? 'action.clockOut' : 'action.clockIn')}
                    variant="primary"
                    disabled={c.busy}
                  />,
                ]
              : []),
          ]}
        />
      }
      body={
        c.data.profile ? (
          <DescriptionList
            label={t(c, 'my.profile')}
            layout="strip"
            items={[
              { id: 'name', label: t(c, 'field.employee'), value: c.data.profile.name },
              { id: 'branch', label: t(c, 'field.branch'), value: c.data.profile.branch },
              { id: 'timezone', label: t(c, 'field.timezone'), value: c.data.profile.timezone },
            ]}
          />
        ) : (
          <EmptyState title={t(c, 'empty.profile')} message={t(c, 'empty.profileHint')} visual="locked" />
        )
      }
    />
  )
}

const leaveSection = (c: Context) => (
  <Section
    title={t(c, 'my.leave')}
    actions={
      c.data.permissions.leave ? (
        <RecordDialogTrigger dialog="leave">
          <Button label={t(c, 'action.requestLeave')} variant="secondary" disabled={c.busy} />
        </RecordDialogTrigger>
      ) : undefined
    }
    body={list(c, 'leaves', c.data.leaves, [
      { key: 'dates', label: t(c, 'field.date'), priority: 'primary', cell: (row) => row.dates },
      { key: 'type', label: t(c, 'field.leaveType'), cell: (row) => row.leaveType },
      { key: 'days', label: t(c, 'field.days'), align: 'end', cell: (row) => row.days },
      {
        key: 'state',
        label: t(c, 'field.state'),
        cell: (row) => (
          <Badge label={t(c, `leaveState.${row.state}`)} tone={LEAVE_TONES[row.state] ?? 'neutral'} />
        ),
      },
    ])}
  />
)

const leaveFields = (c: Context): FieldProps[] => {
  const field = (name: string, props: Partial<FieldProps> = {}): FieldProps => ({
    id: `${LEAVE_FORM}-${name}`,
    name,
    label: t(c, `field.${name === 'leaveTypeId' ? 'leaveType' : name}`),
    value: c.draft(name, ''),
    error: c.fieldError(name),
    disabled: c.busy,
    ...props,
  })
  return [
    field('leaveTypeId', { required: true, help: t(c, 'my.leaveTypeHelp') }),
    field('portion', {
      type: 'select',
      value: c.draft('portion', 'full'),
      options: LEAVE_PORTIONS.map((value) => ({ value, label: t(c, `portion.${value}`) })),
      help: t(c, 'my.portionHelp'),
    }),
    field('dateFrom', { type: 'date', required: true }),
    field('dateTo', { type: 'date', required: true }),
    field('reason', { type: 'textarea', rows: 3, span: 'full' }),
  ]
}

export const myWorkPanelDefinition: RecordDefinition<MyWorkData> = {
  kind: MY_WORK_KIND,
  labels: () => USER_RECORD_LABELS[pageLanguage()],
  context: {
    route: () => `${MY_WORK_CONTEXT}?lang=${pageLanguage()}`,
    query: ['company', 'branch'],
  },
  title: () => '',
  body: (c) => (
    <>
      <Stack
        items={[
          clockSection(c),
          <Section title={t(c, 'my.schedule')} body={list(c, 'schedule', c.data.shifts, hourColumns(c))} />,
          <Section
            title={t(c, 'my.sessions')}
            body={list(c, 'sessions', c.data.sessions, [
              ...hourColumns<MyWorkData['sessions'][number]>(c),
              {
                key: 'state',
                label: t(c, 'field.state'),
                cell: (row) => (
                  <Badge
                    label={t(c, `state.${row.state}`)}
                    tone={row.state === 'closed' ? 'positive' : 'warning'}
                  />
                ),
              },
            ])}
          />,
          leaveSection(c),
        ]}
      />
      {c.data.permissions.punch ? (
        <RecordFieldForm id={PUNCH_FORM} kind={c.kind} command="punch" fields={[]} />
      ) : null}
    </>
  ),
  dialogs: {
    leave: {
      visible: (c) => c.data.permissions.leave,
      title: (c) => t(c, 'my.leaveRequest'),
      description: (c) => t(c, 'my.leaveHint'),
      view: (c) => <RecordFieldForm id={LEAVE_FORM} kind={c.kind} command="leave" fields={leaveFields(c)} />,
      actions: (c) => (
        <RecordActions
          actions={[
            <RecordCloseTrigger>
              <Button label={t(c, 'action.cancel')} variant="secondary" />
            </RecordCloseTrigger>,
            <Button
              type="submit"
              form={LEAVE_FORM}
              label={t(c, 'action.requestLeave')}
              variant="primary"
              loading={c.busy}
            />,
          ]}
        />
      ),
    },
  },
  commands: {
    punch: {
      fn: 'attendance.punch.self',
      refreshOnRefusal: true,
      // Naming the direction keeps a repeated check-in from clocking the employee out.
      input: (_form, c) => ({ expect: c.data.clock.on ? 'out' : 'in' }),
      after: 'refresh',
    },
    leave: {
      fn: 'hr.leave.request',
      form: leaveRequestForm,
      input: (form) =>
        Object.fromEntries(
          ['leaveTypeId', 'dateFrom', 'dateTo', 'portion', 'reason'].map((name) => [
            name,
            String(form.get(name) ?? ''),
          ]),
        ),
      after: { dialog: null },
    },
  },
}

export const myWorkPanel = createRecordPanel(myWorkPanelDefinition)
