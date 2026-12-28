// The activity dialog over my activities: what is due and where, then complete, reschedule or cancel it.
import { AppSwitcherHelp, Badge, Button, DescriptionList, RecordActions, Stack, Surface } from 'faifo-design'
import {
  createRecordModal,
  type RecordContext,
  type RecordDefinition,
} from '../../../../ui/client/record-runtime.tsx'
import {
  RecordCloseTrigger,
  RecordDialogTrigger,
  RecordFieldForm,
  RecordNavigationLink,
} from '../../../../ui/client/record-form.tsx'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { LIST_HELP_WORDS, listHelpDrawer } from '../../../user_backend/screens/list-help.tsx'
import { ACTIVITY_TONES } from './components/columns.ts'
import { activityRescheduleForm } from './form.ts'
import { activityGuide } from './help-content.ts'
import { ACTIVITY_KIND, activityContextPath } from './paths.ts'
import type { ActivityModalData } from './types.ts'

type Context = RecordContext<ActivityModalData>
const COMPLETE_FORM = 'activity-complete'
const RESCHEDULE_FORM = 'activity-reschedule'
const CANCEL_FORM = 'activity-cancel'
const language = () =>
  typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi'
const t = (c: Context, key: string) => c.t(`activity_backend.${key}`)

const facts = (c: Context) => {
  const { due, feedback, note, state, target, type } = c.data.record
  return (
    <DescriptionList
      items={[
        { id: 'target', label: t(c, 'field.target'), value: target || '—' },
        { id: 'type', label: t(c, 'field.type'), value: type },
        { id: 'due', label: t(c, 'field.due'), value: due },
        { id: 'note', label: t(c, 'field.note'), value: note || '—' },
        ...(state === 'done' || state === 'canceled'
          ? [{ id: 'feedback', label: t(c, 'field.feedback'), value: feedback || '—' }]
          : []),
      ]}
    />
  )
}

export const activityModalDefinition: RecordDefinition<ActivityModalData> = {
  kind: ACTIVITY_KIND,
  size: 'default',
  labels: () => USER_RECORD_LABELS[language()],
  context: {
    route: (id) => `${activityContextPath(encodeURIComponent(id))}?lang=${language()}`,
    query: ['company', 'branch'],
  },
  title: (c) => c.data.record.summary,
  status: (c) => (
    <Badge
      label={t(c, `state.${c.data.record.state}`)}
      tone={ACTIVITY_TONES[c.data.record.state] ?? 'neutral'}
    />
  ),
  body: (c) => (
    <>
      <Stack
        items={[
          <Surface body={facts(c)} />,
          c.data.permissions.complete ? (
            <Surface
              body={
                <RecordFieldForm
                  id={COMPLETE_FORM}
                  kind={c.kind}
                  command="complete"
                  fields={[
                    {
                      id: `${COMPLETE_FORM}-feedback`,
                      name: 'feedback',
                      type: 'textarea',
                      rows: 3,
                      span: 'full',
                      label: t(c, 'field.feedback'),
                      help: t(c, 'feedbackHelp'),
                      value: c.draft('feedback', ''),
                      error: c.fieldError('feedback'),
                      disabled: c.busy,
                    },
                  ]}
                />
              }
            />
          ) : null,
        ]}
      />
      {listHelpDrawer('activity-record-help', activityGuide[c.data.lang], c.data.lang)}
    </>
  ),
  actions: (c) => (
    <RecordActions
      actions={[
        <AppSwitcherHelp label={LIST_HELP_WORDS[c.data.lang].trigger} />,
        ...(c.data.record.href
          ? [
              <RecordNavigationLink
                label={t(c, 'action.openRecord')}
                href={c.data.record.href}
                variant="secondary"
              />,
            ]
          : []),
        ...(c.data.permissions.cancel
          ? [
              <RecordDialogTrigger dialog="cancel">
                <Button label={t(c, 'action.cancel')} variant="secondary" disabled={c.busy} />
              </RecordDialogTrigger>,
            ]
          : []),
        ...(c.data.permissions.reschedule
          ? [
              <RecordDialogTrigger dialog="reschedule">
                <Button label={t(c, 'action.reschedule')} variant="secondary" disabled={c.busy} />
              </RecordDialogTrigger>,
            ]
          : []),
        <RecordCloseTrigger>
          <Button label={c.t('recordModal.close')} variant="secondary" />
        </RecordCloseTrigger>,
        ...(c.data.permissions.complete
          ? [
              <Button
                type="submit"
                form={COMPLETE_FORM}
                label={t(c, 'action.complete')}
                variant="primary"
                loading={c.busy}
              />,
            ]
          : []),
      ]}
    />
  ),
  dialogs: {
    reschedule: {
      size: 'small',
      visible: (c) => c.data.permissions.reschedule,
      title: (c) => t(c, 'rescheduleTitle'),
      description: (c) => c.data.record.summary,
      view: (c) => (
        <RecordFieldForm
          id={RESCHEDULE_FORM}
          kind={c.kind}
          command="reschedule"
          fields={[
            {
              id: `${RESCHEDULE_FORM}-dueDate`,
              name: 'dueDate',
              type: 'date',
              required: true,
              span: 'full',
              label: t(c, 'field.newDue'),
              value: c.draft('dueDate', c.data.record.dueDate),
              error: c.fieldError('dueDate'),
              disabled: c.busy,
            },
          ]}
        />
      ),
      actions: (c) => (
        <RecordActions
          actions={[
            <RecordCloseTrigger>
              <Button label={t(c, 'action.back')} variant="secondary" />
            </RecordCloseTrigger>,
            <Button
              type="submit"
              form={RESCHEDULE_FORM}
              label={t(c, 'action.reschedule')}
              variant="primary"
              loading={c.busy}
            />,
          ]}
        />
      ),
    },
    cancel: {
      title: (c) => t(c, 'cancelTitle'),
      visible: (c) => c.data.permissions.cancel,
      view: (c) => <RecordFieldForm id={CANCEL_FORM} kind={c.kind} command="cancel" fields={[]} />,
      confirmation: {
        message: (c) => t(c, 'cancelConfirm'),
        label: (c) => t(c, 'action.cancel'),
        cancelLabel: (c) => t(c, 'action.back'),
        form: () => CANCEL_FORM,
        command: 'cancel',
        variant: 'destructive',
        disabled: (c) => c.busy || !c.data.permissions.cancel,
      },
    },
  },
  commands: {
    complete: {
      fn: 'activity.complete',
      available: (c) => c.data.permissions.complete,
      input: (form, c) => ({ id: c.data.record.id, feedback: String(form.get('feedback') ?? '').trim() }),
      after: 'close',
    },
    reschedule: {
      fn: 'activity.reschedule',
      form: activityRescheduleForm,
      available: (c) => c.data.permissions.reschedule,
      input: (form, c) => ({ id: c.data.record.id, dueDate: String(form.get('dueDate') ?? '') }),
      after: 'close',
    },
    cancel: {
      fn: 'activity.cancel',
      available: (c) => c.data.permissions.cancel,
      input: (_form, c) => ({ id: c.data.record.id }),
      after: 'close',
    },
  },
}

export const activityModal = createRecordModal(activityModalDefinition)
