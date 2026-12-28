import { defineFormSchema } from '@faifoapp/ketjs-view'

const required = { type: 'text', required: true } as const
const optional = { type: 'text' } as const

/** A new request for quotation, checked in the browser before `purchase.createOrder` reads it. */
export const orderForm = defineFormSchema({
  fields: {
    partnerId: required,
    pickingTypeId: required,
    partnerRef: optional,
    dateOrder: optional,
    datePlanned: optional,
    notes: optional,
  },
})

/** The vendor bill raised from an order, before `purchase.createVendorBill` reads it. */
export const orderBillForm = defineFormSchema({
  fields: {
    journalId: required,
    expenseAccountId: required,
    payableAccountId: required,
    taxAccountId: optional,
    invoiceDate: optional,
  },
})
