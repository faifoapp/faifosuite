import { recordModalCreateHref, recordModalHref } from '../../../ui/record-islands.tsx'
import { seeOther } from '../../backend/forms.ts'
import { collectionPages, renderHospitalityCollection } from './collection-page.tsx'
import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'

const kind = 'hospitality.rate'

export const hospitalityRequestRatePlans: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    // Links kept from the old form open the same rate in the list's record modal.
    const create = url.searchParams.get('create') === '1'
    const edit = url.searchParams.get('edit')
    if (create || edit) {
      const target = new URL(url)
      for (const key of ['create', 'edit']) target.searchParams.delete(key)
      return seeOther(
        edit ? recordModalHref(target, { kind, id: edit }) : recordModalCreateHref(target, { kind }),
      )
    }
    return renderHospitalityCollection(ctx, url, req, collectionPages.find((page) => page.id === 'rates')!)
  }
