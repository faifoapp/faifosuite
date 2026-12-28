import { defineFormSchema } from '@faifoapp/ketjs-view'

const text = { type: 'text', nullable: true, empty: 'null' } as const
const required = { type: 'text', required: true } as const

export const vendorPriceForm = defineFormSchema({
  fields: {
    partnerId: required,
    productTemplateId: required,
    productId: text,
    productUomId: required,
    minQty: { type: 'decimal', default: '0' },
    price: { type: 'decimal', default: '0' },
    discount: { type: 'decimal', default: '0' },
    delay: { type: 'int', default: 1 },
    sequence: { type: 'int', default: 1 },
    productCode: text,
    productName: text,
    dateStart: text,
    dateEnd: text,
  },
})

export const vendorPriceFormInput = (read: (name: string) => unknown) =>
  Object.fromEntries(
    Object.entries(vendorPriceForm.fields).flatMap(([name, rule]) => {
      const value = String(read(name) ?? '')
      return rule.default === undefined || value.trim() ? [[name, value]] : []
    }),
  )
