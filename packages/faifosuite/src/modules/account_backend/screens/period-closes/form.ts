import { defineFormSchema } from '@faifoapp/ketjs-view'

/** A period to close; `account.createClosePeriod` also refuses an overlap or an end before its start. */
export const closePeriodForm = defineFormSchema({
  fields: {
    periodKey: { type: 'text', required: true },
    dateFrom: { type: 'date', required: true },
    dateTo: { type: 'date', required: true },
  },
})
