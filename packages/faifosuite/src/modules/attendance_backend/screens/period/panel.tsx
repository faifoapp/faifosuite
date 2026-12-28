// One month inside the attendance workspace: its work entries, then close, reopen and export.
import {
  ActionGroup,
  Badge,
  Button,
  EmptyState,
  FaifoTable,
  Inline,
  LinkButton,
  RecordActions,
  Section,
} from 'faifo-design'
import { NativeLinks } from '../../../../ui/client/island-markup.tsx'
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
import { formatNumber } from '../../../../ui/number-format.ts'
import { pageLanguage, tableLabels } from '../../../hr_backend/screens/shared/panel-words.ts'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { periodReopenForm } from './form.ts'
import { PERIOD_KIND, periodContextPath } from './paths.ts'
import type { PeriodData, PeriodEntry } from './types.ts'

type Context = RecordContext<PeriodData>
const CLOSE_FORM = 'attendance-period-close'
const REOPEN_FORM = 'attendance-period-reopen'
const t = (c: Context, key: string, params?: Record<string, unknown>) =>
  c.t(`attendance_backend.${key}`, params)

const actions = (c: Context) => [
  ...(c.data.exportHref
    ? [
        <NativeLinks>
          <LinkButton href={c.data.exportHref} label={t(c, 'action.export')} variant="secondary" />
        </NativeLinks>,
      ]
    : []),
  ...(c.data.permissions.close
    ? [
        <Button
          type="submit"
          form={CLOSE_FORM}
          label={t(c, 'action.close')}
          variant="primary"
          disabled={c.busy}
        />,
      ]
    : []),
  ...(c.data.permissions.reopen
    ? [
        <RecordDialogTrigger dialog="reopen">
          <Button label={t(c, 'action.reopen')} variant="secondary" disabled={c.busy} />
        </RecordDialogTrigger>,
      ]
    : []),
]

const entryTable = (c: Context) => (
  <FaifoTable<PeriodEntry>
    columns={[
      {
        key: 'employee',
        label: t(c, 'field.employee'),
        priority: 'primary',
        width: 'wide',
        cell: (row) => row.employee,
      },
      { key: 'date', label: t(c, 'field.date'), cell: (row) => row.date },
      ...(['planned', 'worked', 'overtime'] as const).map((key) => ({
        key,
        label: t(c, `field.${key}`),
        align: 'end' as const,
        cell: (row: PeriodEntry) => formatNumber(c.data.lang, row[key]),
      })),
      {
        key: 'exception',
        label: t(c, 'field.exception'),
        cell: (row) =>
          row.exception ? <Badge label={t(c, `exception.${row.exception}`)} tone="warning" /> : '—',
      },
    ]}
    rows={c.data.entries}
    id={(row) => row.id}
    responsive="stack"
    labels={tableLabels(c, {
      loading: 'attendance_backend.period.loading',
      empty: 'attendance_backend.empty.entries',
      emptyHint: 'attendance_backend.empty.entriesHint',
    })}
  />
)

export const periodPanelDefinition: RecordDefinition<PeriodData> = {
  kind: PERIOD_KIND,
  labels: () => USER_RECORD_LABELS[pageLanguage()],
  context: {
    route: (month) => `${periodContextPath(encodeURIComponent(month))}?lang=${pageLanguage()}`,
    query: ['company', 'branch'],
  },
  title: () => '',
  body: (c) => (
    <>
      <Section
        title={`${t(c, 'field.month')} ${c.data.monthLabel}`}
        description={t(c, 'period.summary', {
          count: formatNumber(c.data.lang, c.data.entries.length),
          timezone: c.data.timezone,
        })}
        actions={
          <Inline
            items={[
              <Badge
                label={t(c, `state.${c.data.state}`)}
                tone={c.data.state === 'locked' ? 'positive' : 'neutral'}
              />,
              <ActionGroup actions={actions(c)} />,
            ]}
          />
        }
        body={
          c.data.entries.length ? (
            entryTable(c)
          ) : (
            <EmptyState title={t(c, 'empty.entries')} message={t(c, 'empty.entriesHint')} />
          )
        }
      />
      {c.data.permissions.close ? (
        <RecordFieldForm id={CLOSE_FORM} kind={c.kind} command="close" fields={[]} />
      ) : null}
    </>
  ),
  dialogs: {
    reopen: {
      size: 'small',
      visible: (c) => c.data.permissions.reopen,
      title: (c) => t(c, 'period.reopenTitle'),
      description: (c) => `${t(c, 'field.month')} ${c.data.monthLabel}`,
      view: (c) => (
        <RecordFieldForm
          id={REOPEN_FORM}
          kind={c.kind}
          command="reopen"
          fields={[
            {
              id: 'attendance-period-reason',
              name: 'reason',
              type: 'textarea',
              span: 'full',
              rows: 3,
              label: t(c, 'field.reason'),
              required: true,
              value: c.draft('reason', t(c, 'period.reopenReason')),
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
              form={REOPEN_FORM}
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
    close: {
      fn: 'attendance.period.manageClose',
      refreshOnRefusal: true,
      input: (_form, c) => ({ month: c.data.month, expectedVersion: c.data.version }),
      after: 'refresh',
    },
    reopen: {
      fn: 'attendance.period.manageReopen',
      form: periodReopenForm,
      refreshOnRefusal: true,
      input: (form, c) => ({
        month: c.data.month,
        expectedVersion: c.data.version,
        reason: String(form.get('reason') ?? ''),
      }),
      after: { dialog: null },
    },
  },
}

export const periodPanel = createRecordPanel(periodPanelDefinition)
