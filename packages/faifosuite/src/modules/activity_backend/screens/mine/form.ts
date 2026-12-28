// Moving an activity needs its new day; `activity.reschedule` checks that it may still be moved.
import { defineFormSchema } from '@faifoapp/ketjs-view'

export const activityRescheduleForm = defineFormSchema({
  fields: { dueDate: { type: 'text', required: true } },
})
