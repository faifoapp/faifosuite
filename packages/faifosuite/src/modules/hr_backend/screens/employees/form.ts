// The employee form: one schema for each of the dialog's two commands. `hr.employee.create` and
// `hr.employee.save` check the same rules again, with the branch, timezone and uniqueness only
// they can judge.
import { defineFormSchema } from '@faifoapp/ketjs-view'

export type EmployeeFormValues = {
  code: string
  name: string
  userId: string | null
  homeBranchId: string
  timezone: string
  startDate: string
  endDate: string | null
}

/** What an existing employee's form changes. The name is the person's own record's, so it is not sent. */
export const employeeSaveForm = defineFormSchema<Omit<EmployeeFormValues, 'name'>>({
  fields: {
    code: { type: 'text', required: true, trim: true },
    userId: { type: 'text', nullable: true, trim: true },
    homeBranchId: { type: 'text', required: true },
    timezone: { type: 'text', required: true },
    startDate: { type: 'text', required: true },
    endDate: { type: 'text', nullable: true },
  },
})

export const employeeForm = defineFormSchema<EmployeeFormValues>({
  fields: { ...employeeSaveForm.fields, name: { type: 'text', required: true, trim: true } },
})
