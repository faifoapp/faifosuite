import { reservationWorkspaceRequest } from './reservation-workspace-request.tsx'
import { seeOther } from '../../backend/forms.ts'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'

/** The step an old link names with `action` or `finance`, and the workspace dialog that does it now. */
const dialogs: Record<string, string> = {
  amend: 'amend',
  'check-in': 'checkIn',
  'hold-room': 'hold',
  'release-room-hold': 'release',
  'adjust-departure': 'departure',
  'check-out': 'checkout',
  cancel: 'cancel',
  'no-show': 'noShow',
  deposit: 'deposit',
  guarantee: 'guarantee',
}

export const hospitalityRequestReservationsId: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    const step = url.searchParams.get('finance') ?? url.searchParams.get('action')
    if (req.method !== 'GET' || step === null) return reservationWorkspaceRequest(ctx)(url, req, params)
    const target = new URL(url)
    for (const key of ['action', 'finance']) target.searchParams.delete(key)
    const dialog = Object.hasOwn(dialogs, step) ? dialogs[step] : undefined
    if (dialog) target.searchParams.set('dialog', dialog)
    return seeOther(target.pathname + target.search)
  }
