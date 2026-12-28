import type { FieldProps } from 'faifo-design'
import { recordRelationField } from '../../../../../ui/client/record-relation-field.ts'
import type { RecordContext } from '../../../../../ui/client/record-runtime.tsx'
import type { EmployeeModalData } from '../types.ts'

type Context = RecordContext<EmployeeModalData>
const FORM = 'hr-employee-form'
const t = (c: Context, key: string) => c.t(`hr_backend.${key}`)

const field = (
  c: Context,
  name: Exclude<keyof EmployeeModalData['record'], 'active'>,
  props: Partial<FieldProps> = {},
): FieldProps => ({
  id: `${FORM}-${name}`,
  name,
  label: t(c, `field.${name === 'homeBranchId' ? 'branchId' : name}`),
  value: c.draft(name, String(c.data.record[name] ?? '')),
  error: c.fieldError(name),
  disabled: c.busy || !c.data.permissions.edit,
  ...props,
})

/** The linked account: a searchable choice of names, or its id for a viewer who may not list accounts. */
const account = (c: Context): FieldProps => {
  const base = field(c, 'userId', { help: t(c, 'employees.userHelp') })
  const users = c.data.choices.users
  if (!users) return { ...base, label: t(c, 'field.accountId'), help: t(c, 'employees.userIdHelp') }
  return recordRelationField(c, base, users)
}

/** The employee's fields, short ones side by side: identity, then place, then dates. */
export const employeeFields = (c: Context): FieldProps[] => [
  field(c, 'code', { required: true }),
  field(c, 'name', {
    required: c.creating,
    // The name belongs to the person's partner record once the employee exists.
    ...(c.creating ? {} : { readonly: true, help: t(c, 'employees.nameHelp') }),
  }),
  account(c),
  field(c, 'homeBranchId', {
    type: 'select',
    required: true,
    options: [
      ...(c.data.record.homeBranchId ? [] : [{ value: '', label: t(c, 'field.chooseBranch') }]),
      ...c.data.choices.branches,
    ],
  }),
  field(c, 'startDate', { type: 'date', required: true }),
  ...(c.creating ? [] : [field(c, 'endDate', { type: 'date' })]),
  field(c, 'timezone', {
    type: 'select',
    required: true,
    options: c.data.choices.timezones.map((value) => ({ value, label: value })),
  }),
]

export { FORM as EMPLOYEE_FORM_ID }
