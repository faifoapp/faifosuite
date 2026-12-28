import { readForm } from '../../../backend/forms.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import type { PosList } from '../../shared/list.ts'
import { listOf, namesOf } from '../../shared/read.ts'
import { methodCreate } from '../payment-method-create/routes.ts'
import { methodLink } from '../payment-method-link/routes.ts'
import { methodListView } from './columns.ts'
import { posMethodListSearch } from './spec.ts'

export const paymentMethodsList: PosList = {
  ...methodListView,
  spec: posMethodListSearch,
  permission: 'pos.listPaymentMethods',
  creates: [
    { step: 'link', permission: 'pos.linkPaymentMethod', label: 'pos_backend.action.linkMethod' },
    { step: 'new', permission: 'pos.savePaymentMethod', label: 'pos_backend.action.newMethod' },
  ],
  // The address takes both forms; `action=link` names the one that links a method to a shop.
  post: (ctx) => async (url, req, params) => {
    const form = await readForm(req)
    const target = form.action === 'link' ? methodLink : methodCreate
    return target.submit(form)(ctx)(url, req, params)
  },
  view: (_, row) => ({
    id: String(row.id),
    name: String(row.name),
    journal: String(row.journalName ?? row.journalId),
    cash: _(row.isCash ? 'pos_backend.yes' : 'pos_backend.no'),
  }),
  rows: async (ctx, url, req) => {
    const [methods, journals] = await Promise.all([
      ctx.call('pos.listPaymentMethods', {}, url, req) as Promise<AnyRow[]>,
      listOf(ctx, url, req, 'account.listJournals'),
    ])
    const names = namesOf(journals)
    return methods.map((row) => ({ ...row, journalName: names.get(String(row.journalId)) }))
  },
}
