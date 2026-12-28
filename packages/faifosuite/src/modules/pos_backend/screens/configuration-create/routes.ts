import { choices } from '../../../backend/screen.ts'
import { CONFIGS_PATH } from '../../navigation.ts'
import { createRoutes } from '../../shared/create-route.ts'
import { listOf } from '../../shared/read.ts'
import { configurationDefinition } from './record.tsx'

export const configurationCreate = createRoutes({
  definition: configurationDefinition,
  island: 'pos.configuration',
  guide: 'configurations',
  list: CONFIGS_PATH,
  title: 'pos_backend.action.newConfig',
  command: 'configuration.create',
  permission: 'pos.saveConfig',
  sections: async (ctx, url, req, _) => {
    const [warehouses, pricelists, journals, accounts] = await Promise.all([
      listOf(ctx, url, req, 'stock.listWarehouses'),
      listOf(ctx, url, req, 'pricing.listPricelists'),
      listOf(ctx, url, req, 'account.listJournals'),
      listOf(ctx, url, req, 'account.listAccounts'),
    ])
    const field = (name: string) => _(`pos_backend.field.${name}`)
    return [
      {
        title: _('pos_backend.section.general'),
        fields: [
          { name: 'name', label: field('name'), kind: 'text', required: true },
          {
            name: 'warehouseId',
            label: field('warehouse'),
            kind: 'relation',
            options: choices(warehouses),
            required: true,
          },
          { name: 'pricelistId', label: field('pricelist'), kind: 'relation', options: choices(pricelists) },
          { name: 'maximumDifference', label: field('maximumDifference'), kind: 'amount', value: '0' },
        ],
      },
      {
        title: _('pos_backend.section.accounting'),
        fields: [
          {
            name: 'salesJournalId',
            label: field('salesJournal'),
            kind: 'relation',
            options: choices(journals.filter((row) => row.type === 'sale')),
            required: true,
          },
          {
            name: 'revenueAccountId',
            label: field('revenueAccount'),
            kind: 'relation',
            options: choices(accounts.filter((row) => String(row.accountType).startsWith('income'))),
            required: true,
          },
          {
            name: 'receivableAccountId',
            label: field('receivableAccount'),
            kind: 'relation',
            options: choices(accounts.filter((row) => row.accountType === 'asset_receivable')),
            required: true,
          },
          { name: 'taxAccountId', label: field('taxAccount'), kind: 'relation', options: choices(accounts) },
        ],
      },
    ]
  },
})
