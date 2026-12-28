import type { Translator } from '@faifoapp/ketjs'

export const labelOf = (_: Translator) => (key: string) => _(`sale_backend.orderPayments.${key}`)
export const methodOf = (_: Translator, method: string) => _(`sale_backend.paymentMethod.method.${method}`)
