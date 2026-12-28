import { text, type Route, type RouteEntry, type ServeContext } from '@faifoapp/ketjs'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { hospitalityClientPage } from '../hospitality-admin-page.tsx'
import type { InventoryError } from './data.ts'
import { inventoryReconcileInput, inventoryRulesInput } from './form.ts'
import { inventoryPageView } from './page.tsx'
import { inventoryReturnHash } from './paths.ts'
import { readInventoryPage } from './read.ts'

type Req = Parameters<Route>[1]
type Answer = { ok: boolean; errors?: InventoryError[] }

/** Send a command. Nothing comes back when it was accepted. */
const refusalOf = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  command: string,
  { args, errors }: { args: Record<string, unknown>; errors: InventoryError[] },
): Promise<InventoryError[] | null> => {
  if (errors.length) return errors
  const answer = (await ctx.call(`hospitality_core.${command}`, args, url, req)) as Answer
  return answer.ok ? null : (answer.errors ?? [{ code: 'transition_conflict' }])
}

/** The page after an accepted command, on the week and property it was sent from. */
const doneAddress = (url: URL, status: string, drop: string[], property?: string) => {
  const next = new URL(url)
  for (const key of drop) next.searchParams.delete(key)
  if (property) next.searchParams.set('property', property)
  next.searchParams.set('status', status)
  return next.pathname + next.search
}

/** Rooms left to sell by night, with the two commands of the page: change the rules, check the counts. */
export const hospitalityRequestInventory: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    const canChange = await ctx.allows('hospitality_core.changeInventoryRules', url, req)
    const canReconcile = await ctx.allows('hospitality_core.reconcileInventory', url, req)
    let draft: Record<string, string> | undefined
    let errors: InventoryError[] = []
    let reconciliationErrors: InventoryError[] = []

    if (req.method === 'POST' && url.searchParams.get('action') === 'reconcile') {
      if (!canReconcile) return text('Forbidden', { status: 403 })
      const input = inventoryReconcileInput(await readForm(req))
      const refusal = await refusalOf(ctx, url, req, 'reconcileInventory', input)
      if (!refusal) return seeOther(doneAddress(url, 'reconciled', ['action']))
      reconciliationErrors = refusal
    } else if (req.method === 'POST') {
      if (!canChange) return text('Forbidden', { status: 403 })
      draft = await readForm(req)
      if (draft.operation !== 'change-rules') return text('Unknown action', { status: 400 })
      const refusal = await refusalOf(ctx, url, req, 'changeInventoryRules', inventoryRulesInput(draft))
      if (!refusal)
        return seeOther(
          doneAddress(url, 'saved', ['dialog', 'roomType', 'date', 'action'], draft.propertyId) +
            inventoryReturnHash(url),
        )
      errors = refusal
    }

    const page = await readInventoryPage(ctx, url, req, {
      canChange,
      canReconcile,
      draft,
      errors,
      reconciliationErrors,
    })
    if ('refused' in page) return page.refused
    return hospitalityClientPage(ctx, url, req, {
      title: 'hospitality_core.screen.inventory.title',
      words: ['hospitality_core.screen.inventory.', 'hospitality_core.inventoryWorkbench.'],
      view: inventoryPageView,
      prepare: page.prepare,
    })
  }
