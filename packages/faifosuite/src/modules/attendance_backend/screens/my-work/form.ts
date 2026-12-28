// The leave request form. `hr.leave.request` checks the range, the overlap and the balance, which only the
// server can judge.
import { defineFormSchema } from '@faifoapp/ketjs-view'

export const LEAVE_PORTIONS = ['full', 'morning', 'afternoon'] as const

export const leaveRequestForm = defineFormSchema({
  fields: {
    leaveTypeId: { type: 'text', required: true, trim: true },
    dateFrom: { type: 'text', required: true },
    dateTo: { type: 'text', required: true },
    portion: { type: 'text', required: true, oneOf: [...LEAVE_PORTIONS] },
    reason: { type: 'text', trim: true },
  },
})
