// The leave dialog over the approvals list: what was asked for, then approve or reject.
import { AppSwitcherHelp, Badge, Button, DescriptionList, RecordActions, Stack, Surface } from 'faifo-design'
import type { FieldProps } from 'faifo-design'
import {
  createRecordModal,
  type RecordContext,
  type RecordDefinition,
} from '../../../../ui/client/record-runtime.tsx'
import {
  RecordCloseTrigger,
  RecordDialogTrigger,
  RecordFieldForm,
} from '../../../../ui/client/record-form.tsx'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { HrHelp } from '../shared/help.tsx'
import { dayRange, LEAVE_TONES } from './components/columns.ts'
import { leaveGuide } from './help-content.ts'
import { LEAVE_KIND, leaveContextPath } from './paths.ts'
import type { LeaveModalData } from './types.ts'

type Context = RecordContext<LeaveModalData>
const APPROVE_FORM = 'hr-leave-approve'
const REJECT_FORM = 'hr-leave-reject'
const language = () =>
  typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi'
const t = (c: Context, key: string) => c.t(`hr_backend.${key}`)

const note = (c: Context, form: string): FieldProps => ({
  id: `${form}-note`,
  name: 'note',
  type: 'textarea',
  span: 'full',
  rows: 3,
  label: t(c, 'field.decisionNote'),
  value: c.draft('note', ''),
  error: c.fieldError('note'),
  disabled: c.busy,
})

const decide = (decision: 'approved' | 'rejected') => ({
  fn: 'hr.leave.manageDecision',
  available: (c: Context) => c.data.permissions.decide,
  input: (form: FormData, c: Context) => ({
    id: c.data.record.id,
    decision,
    note: String(form.get('note') ?? '').trim() || null,
  }),
  after: 'close' as const,
})

export const leaveModalDefinition: RecordDefinition<LeaveModalData> = {
  kind: LEAVE_KIND,
  size: 'default',
  labels: () => USER_RECORD_LABELS[language()],
  context: {
    route: (id) => `${leaveContextPath(encodeURIComponent(id))}?lang=${language()}`,
    query: ['company', 'branch'],
  },
  title: (c) => c.data.record.employee,
  status: (c) => (
    <Badge
      label={t(c, `state.${c.data.record.state}`)}
      tone={LEAVE_TONES[c.data.record.state] ?? 'neutral'}
    />
  ),
  body: (c) => {
    const { dateFrom, dateTo, leaveType, reason, requestedDays, id } = c.data.record
    return (
      <>
        <Stack
          items={[
            <Surface
              body={
                <DescriptionList
                  items={[
                    {
                      id: 'range',
                      label: t(c, 'field.leaveDates'),
                      value: dayRange(c.data.lang, dateFrom, dateTo),
                    },
                    { id: 'days', label: t(c, 'field.days'), value: requestedDays },
                    { id: 'type', label: t(c, 'field.leaveType'), value: leaveType },
                    { id: 'request', label: t(c, 'field.requestId'), value: id },
                    { id: 'reason', label: t(c, 'field.reason'), value: reason || '—' },
                  ]}
                />
              }
            />,
            c.data.permissions.decide ? (
              <Surface
                body={
                  <RecordFieldForm
                    id={APPROVE_FORM}
                    kind={c.kind}
                    command="approve"
                    fields={[note(c, APPROVE_FORM)]}
                  />
                }
              />
            ) : null,
          ]}
        />
        <HrHelp id="hr-leave-record-help" guide={leaveGuide} lang={c.data.lang} />
      </>
    )
  },
  actions: (c) => (
    <RecordActions
      actions={[
        <AppSwitcherHelp label={HELP[c.data.lang].trigger} />,
        <RecordCloseTrigger>
          <Button label={c.t('recordModal.close')} variant="secondary" />
        </RecordCloseTrigger>,
        ...(c.data.permissions.decide
          ? [
              <RecordDialogTrigger dialog="reject">
                <Button label={t(c, 'action.reject')} variant="secondary" disabled={c.busy} />
              </RecordDialogTrigger>,
              <Button
                type="submit"
                form={APPROVE_FORM}
                label={t(c, 'action.approve')}
                variant="primary"
                loading={c.busy}
              />,
            ]
          : []),
      ]}
    />
  ),
  dialogs: {
    reject: {
      size: 'small',
      visible: (c) => c.data.permissions.decide,
      title: (c) => t(c, 'leaves.rejectTitle'),
      description: (c) => c.data.record.employee,
      view: (c) => (
        <RecordFieldForm id={REJECT_FORM} kind={c.kind} command="reject" fields={[note(c, REJECT_FORM)]} />
      ),
      actions: (c) => (
        <RecordActions
          actions={[
            <RecordCloseTrigger>
              <Button label={t(c, 'action.cancel')} variant="secondary" />
            </RecordCloseTrigger>,
            <Button
              type="submit"
              form={REJECT_FORM}
              label={t(c, 'action.reject')}
              variant="destructive"
              loading={c.busy}
            />,
          ]}
        />
      ),
    },
  },
  commands: { approve: decide('approved'), reject: decide('rejected') },
}

export const leaveModal = createRecordModal(leaveModalDefinition)
