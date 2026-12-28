import { randomUUID } from 'node:crypto'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import type { readForm } from '../../../backend/forms.ts'
import { optional } from '../../../backend/screen.ts'

export const createPurchaseOrder = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  form: Awaited<ReturnType<typeof readForm>>,
) =>
  ctx.call(
    'purchase.createOrder',
    {
      id: randomUUID(),
      partnerId: form.partnerId ?? '',
      partnerRef: form.partnerRef ?? '',
      pickingTypeId: form.pickingTypeId ?? '',
      ...optional(form, 'dateOrder'),
      ...optional(form, 'datePlanned'),
      ...optional(form, 'notes'),
    },
    url,
    req,
  )
