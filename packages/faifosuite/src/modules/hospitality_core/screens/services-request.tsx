import { collectionPages, renderHospitalityCollection } from './collection-page.tsx'
import { readForm } from '../../backend/forms.ts'
import { redirected } from './request/common.tsx'
import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'

export const hospitalityRequestServices: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'GET') {
      const record =
        url.searchParams.get('line') ||
        url.searchParams.get('edit') ||
        (url.searchParams.has('create') ? 'new' : null)
      if (record && !url.searchParams.has('record'))
        url.searchParams.set('record', `hospitality.service:${record}`)
      for (const key of ['create', 'line', 'edit']) url.searchParams.delete(key)
      return renderHospitalityCollection(
        ctx,
        url,
        req,
        collectionPages.find((item) => item.id === 'services')!,
      )
    }
    if (req.method === 'POST') {
      const form = await readForm(req)
      let result: { ok?: boolean }
      if (form.operation === 'save-property-charge')
        result = (await ctx.call(
          'hospitality_core.savePropertyCharge',
          {
            id: form.id ?? '',
            propertyId: form.propertyId ?? '',
            chargeType: form.chargeType ?? '',
            name: form.name ?? '',
            amount: form.amount ?? '',
            description: form.description || undefined,
            active: form.active === '1',
          },
          url,
          req,
        )) as { ok?: boolean }
      else if (form.operation === 'save-extra-line') {
        const target = form.target ?? ''
        const separator = target.indexOf(':')
        const targetType = separator > 0 ? target.slice(0, separator) : ''
        const targetId = separator > 0 ? target.slice(separator + 1) : ''
        result = (await ctx.call(
          'hospitality_core.saveExtraLine',
          {
            id: form.id ?? '',
            ...(targetType === 'reservation' ? { reservationId: targetId } : {}),
            ...(targetType === 'stay' ? { stayId: targetId } : {}),
            productId: form.productId ?? '',
            description: form.description || undefined,
            quantity: form.quantity || undefined,
            unitPrice: form.unitPrice || undefined,
            recurrence: form.recurrence || undefined,
            active: form.active === '1',
          },
          url,
          req,
        )) as { ok?: boolean }
      } else if (form.operation === 'materialize-extra')
        result = (await ctx.call(
          'hospitality_core.materializeExtraLine',
          {
            id: form.id ?? '',
            serviceDate: form.serviceDate || undefined,
            quantity: form.quantity || undefined,
            requestKey: form.requestKey || undefined,
          },
          url,
          req,
        )) as { ok?: boolean }
      else return text('unknown action', { status: 400 })
      return redirected(url, result.ok ? 'saved' : 'invalid', {
        property: form.propertyId || url.searchParams.get('property') || undefined,
      })
    }
    return text('GET or POST', { status: 405 })
  }
