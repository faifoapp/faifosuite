// The employee dialog over the list: create, edit, archive and restore.
import { AppSwitcherHelp, Badge, Button, RecordActions, Surface } from 'faifo-design'
import {
  createRecordModal,
  type RecordContext,
  type RecordDefinition,
  type RecordDialog,
} from '../../../../ui/client/record-runtime.tsx'
import {
  RecordCloseTrigger,
  RecordDialogTrigger,
  RecordFieldForm,
} from '../../../../ui/client/record-form.tsx'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { HrHelp } from '../shared/help.tsx'
import { EMPLOYEE_FORM_ID, employeeFields } from './components/employee-fields.tsx'
import { employeeForm, employeeSaveForm } from './form.ts'
import { employeeGuide } from './help-content.ts'
import { EMPLOYEE_KIND, employeeContextPath } from './paths.ts'
import type { EmployeeModalData } from './types.ts'

type Context = RecordContext<EmployeeModalData>
const language = () =>
  typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi'
const t = (c: Context, key: string) => c.t(`hr_backend.${key}`)

const lifecycle = (name: 'archive' | 'restore'): RecordDialog<EmployeeModalData> => ({
  title: (c) => t(c, `employees.${name}Title`),
  view: (c) => <RecordFieldForm id={`hr-employee-${name}`} kind={c.kind} command={name} fields={[]} />,
  confirmation: {
    message: (c) => t(c, `employees.${name}Confirm`),
    label: (c) => t(c, `action.${name}`),
    cancelLabel: (c) => t(c, 'action.cancel'),
    form: () => `hr-employee-${name}`,
    command: name,
    variant: name === 'archive' ? 'destructive' : 'primary',
    disabled: (c) => c.busy || !c.data.permissions.edit,
  },
})

/** Everything `hr.employee.save` keeps that the form does not show. */
const saved = (c: Context) => {
  const { id, partnerId, departmentId, jobId } = c.data.record
  return { id, partnerId, departmentId, jobId }
}

const setActive = (active: boolean) => ({
  fn: 'hr.employee.save',
  input: (_form: FormData, c: Context) => {
    const { code, userId, homeBranchId, timezone, startDate, endDate } = c.data.record
    return {
      ...saved(c),
      code,
      userId: userId || null,
      homeBranchId,
      timezone,
      startDate,
      endDate: endDate || null,
      active,
    }
  },
  after: 'reload' as const,
})

const typed = (form: FormData) => {
  const value = (name: string) => String(form.get(name) ?? '')
  return {
    code: value('code'),
    userId: value('userId') || null,
    homeBranchId: value('homeBranchId'),
    timezone: value('timezone'),
    startDate: value('startDate'),
  }
}

export const employeeModalDefinition: RecordDefinition<EmployeeModalData> = {
  kind: EMPLOYEE_KIND,
  size: 'default',
  labels: () => USER_RECORD_LABELS[language()],
  context: {
    route: (id, creating) =>
      `${employeeContextPath(creating ? 'new' : encodeURIComponent(id))}?lang=${language()}`,
    query: ['company', 'branch'],
  },
  title: (c) => (c.creating ? t(c, 'employees.create') : c.data.record.name),
  status: (c) =>
    c.creating ? undefined : (
      <Badge
        label={t(c, c.data.record.active ? 'state.active' : 'state.archived')}
        tone={c.data.record.active ? 'positive' : 'neutral'}
      />
    ),
  body: (c) => (
    <>
      <Surface
        body={
          <RecordFieldForm
            kind={c.kind}
            id={EMPLOYEE_FORM_ID}
            command={c.creating ? 'create' : 'save'}
            columns={2}
            fields={employeeFields(c)}
            noValidate
          />
        }
      />
      <HrHelp id="hr-employee-record-help" guide={employeeGuide} lang={c.data.lang} />
    </>
  ),
  actions: (c) => (
    <RecordActions
      actions={[
        <AppSwitcherHelp label={HELP[c.data.lang].trigger} />,
        ...(!c.creating && c.data.permissions.edit
          ? [
              <RecordDialogTrigger dialog={c.data.record.active ? 'archive' : 'restore'}>
                <Button
                  label={t(c, c.data.record.active ? 'action.archive' : 'action.restore')}
                  variant="secondary"
                  disabled={c.busy}
                />
              </RecordDialogTrigger>,
            ]
          : []),
        <RecordCloseTrigger>
          <Button
            label={c.data.permissions.edit ? t(c, 'action.cancel') : c.t('recordModal.close')}
            variant="secondary"
          />
        </RecordCloseTrigger>,
        ...(c.data.permissions.edit
          ? [
              <Button
                type="submit"
                form={EMPLOYEE_FORM_ID}
                label={t(c, c.creating ? 'action.create' : 'action.save')}
                variant="primary"
                loading={c.busy}
              />,
            ]
          : []),
      ]}
    />
  ),
  dialogs: { archive: lifecycle('archive'), restore: lifecycle('restore') },
  commands: {
    create: {
      fn: 'hr.employee.create',
      form: employeeForm,
      input: (form, c) => ({
        id: c.data.record.id,
        name: String(form.get('name') ?? ''),
        ...typed(form),
        endDate: null,
      }),
      after: 'close',
    },
    save: {
      fn: 'hr.employee.save',
      form: employeeSaveForm,
      input: (form, c) => ({
        ...saved(c),
        ...typed(form),
        endDate: String(form.get('endDate') ?? '') || null,
        active: c.data.record.active,
      }),
      after: 'close',
    },
    archive: setActive(false),
    restore: setActive(true),
  },
}

export const employeeModal = createRecordModal(employeeModalDefinition)
