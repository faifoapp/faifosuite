import { randomUUID } from 'node:crypto'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { formRefusal, formRefusalIssues } from '../../../backend/forms.ts'
import type { readForm } from '../../../backend/forms.ts'
import { vendorPriceForm, vendorPriceFormInput } from '../vendor-price/form.ts'

/** The native price form, checked with the schema the page's own form uses. */
export const saveSupplierInfo = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  form: Awaited<ReturnType<typeof readForm>>,
) => {
  const refusal = formRefusal(ctx.translate(ctx.localeOf(url, req)))
  const values = refusal.check(
    vendorPriceForm,
    vendorPriceFormInput((name) => form[name]),
  )
  if (!values) return { ok: false, errors: formRefusalIssues(refusal, vendorPriceForm) }
  return ctx.call('purchase.saveSupplierInfo', { id: randomUUID(), ...values }, url, req)
}
